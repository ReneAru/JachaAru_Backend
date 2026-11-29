import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource, In, Not, Repository } from 'typeorm';
import { createHash } from 'crypto';
import { FragmentoRag } from '../../entities/fragmento-rag.entity';
import { PROVEEDOR_IA } from './proveedores';
import type { MensajeChat, ProveedorIA } from './proveedores';
import {
  DocumentoConocimiento,
  FUENTES_CONOCIMIENTO,
} from './fuentes-conocimiento';

/** Orígenes que solo se usan para usuarios con sesión iniciada. */
const ORIGENES_PRIVADOS = new Set(['consulta']);

/** Tamaño máximo (caracteres) de cada fragmento enviado a embeddings. */
const TAM_FRAGMENTO = 1500;
/** Fragmentos que se envían juntos al proveedor de embeddings. */
const LOTE_EMBEDDINGS = 16;

export interface FuenteRespuesta {
  origen: string;
  origenId: number;
  titulo: string;
  similitud: number;
}

export interface RespuestaAsistente {
  respuesta: string;
  fuentes: FuenteRespuesta[];
}

export interface EstadoAsistente {
  proveedor: string;
  modeloChat: string;
  modeloEmbeddings: string;
  disponible: boolean;
  fragmentos: number;
  indexando: boolean;
  ultimaIndexacion: string | null;
  ultimoError: string | null;
}

interface FragmentoEnMemoria {
  origen: string;
  origenId: number;
  titulo: string;
  contenido: string;
  vector: Float32Array;
  norma: number;
}

const PROMPT_SISTEMA = `Eres el asistente de Jacha Aru, la plataforma de consultas de datos de Fundación ARU (Bolivia).
Respondes en español, de forma clara y breve, usando SOLO la información del CONTEXTO.
- Si el contexto no alcanza para responder, dilo y sugiere registrar una consulta con filtro o una consulta compleja para que el equipo de investigación la atienda.
- No inventes cifras, años ni fuentes. Cuando des un dato, menciona su año, unidad y fuente si aparecen en el contexto.
- Para preguntas de evolución o tendencia, usa la sección "Tendencias" del contexto tal como está: no recalcules ni inviertas la dirección (subió/bajó).
- Cita los fragmentos que uses con su número entre corchetes, p. ej. [2].`;

@Injectable()
export class AsistenteService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(AsistenteService.name);
  private cache: FragmentoEnMemoria[] | null = null;
  private indexacion: Promise<number> | null = null;
  private ultimaIndexacion: Date | null = null;
  private ultimoError: string | null = null;
  private timer?: NodeJS.Timeout;
  private readonly topK: number;
  private readonly intervaloMs: number;

  constructor(
    @Inject(PROVEEDOR_IA) private ia: ProveedorIA,
    @InjectRepository(FragmentoRag) private repo: Repository<FragmentoRag>,
    private dataSource: DataSource,
    config: ConfigService,
  ) {
    this.topK = Number(config.get('IA_TOP_K', 6));
    this.intervaloMs =
      Number(config.get('IA_REINDEXAR_MINUTOS', 60)) * 60 * 1000;
  }

  onApplicationBootstrap(): void {
    // Indexa en segundo plano: la API arranca aunque el proveedor no responda.
    void this.indexar().catch(() => undefined);
    if (this.intervaloMs > 0) {
      this.timer = setInterval(
        () => void this.indexar().catch(() => undefined),
        this.intervaloMs,
      );
      this.timer.unref();
    }
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async estado(): Promise<EstadoAsistente> {
    return {
      proveedor: this.ia.nombre,
      modeloChat: this.ia.modeloChat,
      modeloEmbeddings: this.ia.modeloEmbeddings,
      disponible: await this.ia.disponible(),
      fragmentos: await this.repo.count(),
      indexando: this.indexacion !== null,
      ultimaIndexacion: this.ultimaIndexacion?.toISOString() ?? null,
      ultimoError: this.ultimoError,
    };
  }

  /** Sincroniza la base de conocimiento; si ya hay una en curso, la reutiliza. */
  indexar(): Promise<number> {
    this.indexacion ??= this.sincronizar().finally(() => {
      this.indexacion = null;
    });
    return this.indexacion;
  }

  private async sincronizar(): Promise<number> {
    try {
      const documentos: DocumentoConocimiento[] = [];
      for (const fuente of FUENTES_CONOCIMIENTO) {
        documentos.push(...(await fuente(this.dataSource)));
      }

      const deseados = documentos.flatMap((doc) =>
        dividir(doc.texto).map((contenido, i) => ({
          clave: `${doc.origen}:${doc.origenId}#${i}`,
          origen: doc.origen,
          origenId: doc.origenId,
          titulo: doc.titulo.slice(0, 300),
          contenido,
          // El modelo forma parte de la huella: al cambiarlo se recalcula todo.
          huella: sha256(`${this.ia.modeloEmbeddings}\n${contenido}`),
        })),
      );

      const existentes = new Map(
        (await this.repo.find({ select: ['clave', 'huella'] })).map((f) => [
          f.clave,
          f.huella,
        ]),
      );
      const pendientes = deseados.filter(
        (d) => existentes.get(d.clave) !== d.huella,
      );

      for (let i = 0; i < pendientes.length; i += LOTE_EMBEDDINGS) {
        const lote = pendientes.slice(i, i + LOTE_EMBEDDINGS);
        const vectores = await this.ia.embeddings(
          lote.map((d) => `${d.titulo}\n${d.contenido}`),
        );
        await this.repo.upsert(
          lote.map((d, j) => ({ ...d, embedding: vectores[j] })),
          ['clave'],
        );
      }

      const claves = deseados.map((d) => d.clave);
      const borrados = claves.length
        ? await this.repo.delete({ clave: Not(In(claves)) })
        : await this.repo.clear().then(() => ({ affected: existentes.size }));

      if (pendientes.length || borrados.affected) {
        this.logger.log(
          `Asistente: ${pendientes.length} fragmentos indexados, ${borrados.affected ?? 0} eliminados (${deseados.length} en total)`,
        );
        this.cache = null;
      }
      this.ultimaIndexacion = new Date();
      this.ultimoError = null;
      return pendientes.length;
    } catch (e) {
      this.ultimoError = (e as Error).message;
      this.logger.warn(
        `No se pudo indexar la base de conocimiento: ${this.ultimoError}`,
      );
      throw e;
    }
  }

  private async fragmentos(): Promise<FragmentoEnMemoria[]> {
    if (!this.cache) {
      const filas = await this.repo.find();
      this.cache = filas.map((f) => {
        const vector = Float32Array.from(f.embedding);
        return {
          origen: f.origen,
          origenId: f.origenId,
          titulo: f.titulo,
          contenido: f.contenido,
          vector,
          norma: norma(vector),
        };
      });
    }
    return this.cache;
  }

  /** Recupera los fragmentos más parecidos a la pregunta y genera la respuesta. */
  async preguntar(
    pregunta: string,
    historial: MensajeChat[] = [],
    opciones: { incluirPrivados: boolean } = { incluirPrivados: true },
  ): Promise<RespuestaAsistente> {
    const base = await this.fragmentos();
    if (!base.length) {
      throw new ServiceUnavailableException(
        'El asistente aún no tiene información indexada. Intenta en unos minutos.',
      );
    }

    let consulta: Float32Array;
    try {
      const [v] = await this.ia.embeddings([pregunta]);
      consulta = Float32Array.from(v);
    } catch (e) {
      this.logger.warn(
        `Proveedor de IA no disponible: ${(e as Error).message}`,
      );
      throw new ServiceUnavailableException(
        'El asistente de IA no está disponible en este momento.',
      );
    }

    const nq = norma(consulta);
    const similares = base
      .filter(
        (f) =>
          f.vector.length === consulta.length &&
          (opciones.incluirPrivados || !ORIGENES_PRIVADOS.has(f.origen)),
      )
      .map((f) => ({
        f,
        s: producto(f.vector, consulta) / (f.norma * nq || 1),
      }))
      .sort((a, b) => b.s - a.s)
      .slice(0, this.topK);

    const contexto = similares
      .map(({ f }, i) => `[${i + 1}] ${f.titulo}\n${f.contenido}`)
      .join('\n\n');

    const mensajes: MensajeChat[] = [
      { role: 'system', content: PROMPT_SISTEMA },
      ...historial.slice(-6),
      {
        role: 'user',
        content: `CONTEXTO:\n${contexto}\n\nPREGUNTA: ${pregunta}`,
      },
    ];

    // Sin modelo de chat, o si no responde a tiempo, se arma una respuesta
    // directa con las líneas del catálogo que mejor coinciden con la pregunta.
    let respuesta: string;
    if (!this.ia.modeloChat) {
      respuesta = respuestaDirecta(
        pregunta,
        similares.map(({ f }) => f),
      );
    } else {
      try {
        respuesta = await this.ia.chat(mensajes);
      } catch (e) {
        this.logger.warn(
          `Modelo de chat no disponible, se responde con el catálogo: ${(e as Error).message}`,
        );
        respuesta = respuestaDirecta(
          pregunta,
          similares.map(({ f }) => f),
        );
      }
    }

    return {
      respuesta: respuesta.trim(),
      // Un mismo registro puede aportar varios fragmentos: se lista una vez.
      fuentes: similares
        .filter(
          ({ f }, i) =>
            similares.findIndex(
              (o) => o.f.origen === f.origen && o.f.origenId === f.origenId,
            ) === i,
        )
        .map(({ f, s }) => ({
          origen: f.origen,
          origenId: f.origenId,
          titulo: f.titulo,
          similitud: Math.round(s * 1000) / 1000,
        })),
    };
  }
}

const VACIAS = new Set(
  'a al como con cual cuales cuál cuáles cuanto cuánto de del el en es esta este fue ha han hay la las lo los mas más me mi para por que qué se sobre su sus un una uno y o ultimo último ultima última año años dato datos'.split(
    ' ',
  ),
);

function palabras(texto: string): string[] {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !VACIAS.has(w));
}

/**
 * Respuesta sin modelo de lenguaje: el encabezado del fragmento más parecido
 * (último dato nacional y su cambio) y las líneas que más palabras comparten
 * con la pregunta. Es básica pero rápida y no inventa cifras.
 */
export function respuestaDirecta(
  pregunta: string,
  fragmentos: { titulo: string; contenido: string }[],
): string {
  if (!fragmentos.length) {
    return 'No encontré información sobre eso en el catálogo. Puedes registrar una consulta para que el equipo de investigación la atienda.';
  }
  const claves = new Set(palabras(pregunta));
  const years = new Set(pregunta.match(/\b(19|20)\d{2}\b/g) ?? []);
  const comoSeMide =
    /c[oó]mo se (mide|calcula|define)|metodolog|qu[eé] (es|significa|mide)|defin/i.test(
      pregunta,
    );
  const [principal] = fragmentos;
  const encabezado = principal.contenido.split('\n')[0];
  const vistas = new Set<string>([encabezado]);
  const lineas = fragmentos
    .slice(0, 2)
    .flatMap((f) => f.contenido.split('\n').slice(1))
    .map((l) => l.replace(/^- /, '').trim())
    .filter((l) => {
      if (!l || vistas.has(l)) return false;
      vistas.add(l);
      return !/^(Unidad|Temas|Valores por año|Tendencias)/.test(l);
    })
    .map((l, i) => {
      const fila = /^(\d{4}):/.exec(l);
      const texto = /^(Descripción|Metodología)/.test(l);
      let puntos = palabras(l).filter((w) => claves.has(w)).length;
      if (fila) puntos = years.has(fila[1]) ? puntos + 3 : 0;
      else if (puntos > 0 && /\b(subió|bajó|se mantuvo)\b/.test(l)) puntos += 2;
      if (texto) puntos = comoSeMide ? puntos + 3 : 0;
      const corta = l.length > 320 ? `${l.slice(0, 317)}…` : l;
      return { l: corta, i, puntos };
    })
    .filter((x) => x.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos || a.i - b.i)
    .slice(0, 3)
    .map((x) => `• ${x.l}`);
  return [
    'Según el catálogo de Fundación ARU:',
    `• ${encabezado.replace(/^Indicador: /, '')}`,
    ...lineas,
    '',
    'Respuesta directa del catálogo. Para un análisis a medida, registra una consulta.',
  ].join('\n');
}

function sha256(texto: string): string {
  return createHash('sha256').update(texto).digest('hex');
}

function producto(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norma(v: Float32Array): number {
  return Math.sqrt(producto(v, v));
}

/** Divide un texto largo en fragmentos, respetando saltos de línea. */
export function dividir(texto: string, max = TAM_FRAGMENTO): string[] {
  if (texto.length <= max) return [texto];
  const [cabecera, ...resto] = texto.split('\n');
  const partes: string[] = [];
  let actual = cabecera;
  for (const linea of resto) {
    if (actual.length + linea.length + 1 > max && actual !== cabecera) {
      partes.push(actual);
      // Cada fragmento repite la primera línea para no perder de qué trata.
      actual = cabecera;
    }
    actual += `\n${linea}`;
  }
  partes.push(actual);
  return partes;
}
