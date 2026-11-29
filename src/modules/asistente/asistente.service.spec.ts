import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { createHash } from 'crypto';
import { FragmentoRag } from '../../entities/fragmento-rag.entity';
import type { DocumentoConocimiento } from './fuentes-conocimiento';
import type { MensajeChat, ProveedorIA } from './proveedores';
import {
  AsistenteService,
  dividir,
  respuestaDirecta,
} from './asistente.service';

// Las fuentes reales consultan la base; aquí se reemplazan por documentos fijos.
const mockDocumentos: DocumentoConocimiento[] = [];
jest.mock('./fuentes-conocimiento', () => ({
  FUENTES_CONOCIMIENTO: [() => Promise.resolve(mockDocumentos)],
}));

const huella = (modelo: string, contenido: string) =>
  createHash('sha256').update(`${modelo}\n${contenido}`).digest('hex');

// ---------------------------------------------------------------- dividir

describe('dividir', () => {
  it('devuelve el texto tal cual si no supera el máximo', () => {
    expect(dividir('Indicador: X\n- 2020: 1', 100)).toEqual([
      'Indicador: X\n- 2020: 1',
    ]);
  });

  it('parte en saltos de línea y repite la cabecera en cada fragmento', () => {
    const lineas = Array.from({ length: 10 }, (_, i) => `- linea ${i} xxxxx`);
    const texto = ['CABECERA', ...lineas].join('\n');
    const partes = dividir(texto, 60);
    expect(partes.length).toBeGreaterThan(1);
    for (const p of partes) {
      expect(p.startsWith('CABECERA\n')).toBe(true);
      expect(p.length).toBeLessThanOrEqual(60);
    }
    // No se pierde ni duplica ninguna línea.
    const recuperadas = partes.flatMap((p) => p.split('\n').slice(1));
    expect(recuperadas).toEqual(lineas);
  });

  it('una línea más larga que el máximo queda en su propio fragmento, sin fragmentos vacíos', () => {
    const larga = 'x'.repeat(80);
    const partes = dividir(`CAB\n- corta\n${larga}\n- otra`, 40);
    expect(partes).toEqual(['CAB\n- corta', `CAB\n${larga}`, 'CAB\n- otra']);
  });
});

// ---------------------------------------------------------------- respuestaDirecta

describe('respuestaDirecta', () => {
  const fragmento = {
    titulo: 'Tasa de pobreza',
    contenido: [
      'Indicador: Tasa de pobreza — último dato nacional (2022): 36.4 %',
      'Unidad: %',
      'Temas: Pobreza (Social)',
      'Tendencias (calculadas por el sistema, usar tal cual):',
      '- Bolivia: bajó de 60 (2005) a 36.4 (2022), -23.6 puntos.',
      '- Rural: subió de 50 (2020) a 52 (2022), +2 puntos.',
      'Descripción: Porcentaje de personas bajo la línea de pobreza.',
      'Valores por año (del más reciente al más antiguo):',
      '- 2022: Bolivia 36.4; Rural 52',
      '- 2021: Bolivia 37.2; Rural 51',
    ].join('\n'),
  };

  it('sin fragmentos sugiere registrar una consulta', () => {
    expect(respuestaDirecta('pobreza', [])).toMatch(
      /No encontré información.*registrar una consulta/,
    );
  });

  it('encabeza con la primera línea del fragmento más parecido, sin el prefijo', () => {
    const r = respuestaDirecta('pobreza', [fragmento]);
    const lineas = r.split('\n');
    expect(lineas[0]).toBe('Según el catálogo de Fundación ARU:');
    expect(lineas[1]).toBe(
      '• Tasa de pobreza — último dato nacional (2022): 36.4 %',
    );
    expect(r).toContain('Respuesta directa del catálogo.');
  });

  it('incluye la fila del año preguntado y omite los otros años', () => {
    const r = respuestaDirecta('pobreza en 2021', [fragmento]);
    expect(r).toContain('• 2021: Bolivia 37.2; Rural 51');
    expect(r).not.toContain('2022: Bolivia');
  });

  it('prioriza las tendencias que comparten palabras con la pregunta', () => {
    const r = respuestaDirecta('cómo evolucionó la pobreza rural', [fragmento]);
    const viñetas = r.split('\n').filter((l) => l.startsWith('• '));
    expect(viñetas[1]).toBe(
      '• Rural: subió de 50 (2020) a 52 (2022), +2 puntos.',
    );
  });

  it('la descripción solo aparece si se pregunta cómo se mide o qué es', () => {
    expect(respuestaDirecta('pobreza rural', [fragmento])).not.toContain(
      'Descripción:',
    );
    expect(respuestaDirecta('¿Qué es la pobreza?', [fragmento])).toContain(
      '• Descripción: Porcentaje de personas',
    );
  });

  it('nunca repite las líneas de unidad, temas ni títulos de sección', () => {
    const r = respuestaDirecta('unidad temas pobreza social', [fragmento]);
    expect(r).not.toMatch(/• (Unidad|Temas|Valores por año|Tendencias)/);
  });

  it('limita a tres líneas de detalle y recorta las muy largas', () => {
    const largo = {
      titulo: 'X',
      contenido: [
        'Indicador: Agua',
        ...Array.from({ length: 6 }, (_, i) => `- agua potable dato ${i}`),
        `- agua ${'muy larga '.repeat(50)}`,
      ].join('\n'),
    };
    const r = respuestaDirecta('agua potable', [largo]);
    const viñetas = r.split('\n').filter((l) => l.startsWith('• '));
    expect(viñetas).toHaveLength(4); // encabezado + 3
    const corta = respuestaDirecta('muy larga', [largo])
      .split('\n')
      .find((l) => l.includes('muy larga'))!;
    expect(corta.endsWith('…')).toBe(true);
    expect(corta.length).toBeLessThanOrEqual(2 + 318);
  });

  it('usa a lo sumo los dos primeros fragmentos', () => {
    const otro = (n: number) => ({
      titulo: `F${n}`,
      contenido: `Indicador: F${n}\n- pobreza fragmento ${n}`,
    });
    const r = respuestaDirecta('pobreza fragmento', [
      otro(1),
      otro(2),
      otro(3),
    ]);
    expect(r).toContain('fragmento 1');
    expect(r).toContain('fragmento 2');
    expect(r).not.toContain('fragmento 3');
  });
});

// ---------------------------------------------------------------- AsistenteService

type Fila = Partial<FragmentoRag> & { clave: string };

function crearRepo(inicial: Fila[] = []) {
  const filas = new Map<string, Fila>(inicial.map((f) => [f.clave, f]));
  return {
    filas,
    count: jest.fn(() => Promise.resolve(filas.size)),
    find: jest.fn(() => Promise.resolve([...filas.values()])),
    upsert: jest.fn((lote: Fila[]) => {
      for (const f of lote) filas.set(f.clave, f);
      return Promise.resolve();
    }),
    delete: jest.fn(() => Promise.resolve({ affected: 0 })),
    clear: jest.fn(() => {
      filas.clear();
      return Promise.resolve();
    }),
  };
}

interface IAFalsa {
  nombre: string;
  modeloChat: string;
  modeloEmbeddings: string;
  embeddings: jest.Mock;
  chat: jest.Mock;
  disponible: jest.Mock;
}

function crearIA(opciones: Partial<IAFalsa> = {}): IAFalsa {
  return {
    nombre: 'falso',
    modeloChat: 'chat-1',
    modeloEmbeddings: 'emb-1',
    // Vector determinista: [largo del texto, 1].
    embeddings: jest.fn((textos: string[]) =>
      Promise.resolve(textos.map((t) => [t.length, 1])),
    ),
    chat: jest.fn(() => Promise.resolve('  Respuesta del modelo [1]  ')),
    disponible: jest.fn(() => Promise.resolve(true)),
    ...opciones,
  };
}

const config = (valores: Record<string, unknown> = {}) =>
  ({
    get: (clave: string, defecto?: unknown) => valores[clave] ?? defecto,
  }) as unknown as ConfigService;

function crearServicio(
  ia: ReturnType<typeof crearIA>,
  repo: ReturnType<typeof crearRepo>,
  valores: Record<string, unknown> = {},
) {
  return new AsistenteService(
    ia as unknown as ProveedorIA,
    repo as unknown as Repository<FragmentoRag>,
    {} as DataSource,
    config(valores),
  );
}

const fragmento = (
  origen: string,
  origenId: number,
  embedding: number[],
  sufijo = '',
): Fila => ({
  clave: `${origen}:${origenId}#${sufijo || 0}`,
  origen,
  origenId,
  titulo: `${origen} ${origenId}`,
  contenido: `Indicador: ${origen} ${origenId}${sufijo}\n- pobreza dato ${origenId}`,
  embedding,
});

describe('AsistenteService', () => {
  beforeEach(() => {
    mockDocumentos.length = 0;
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('preguntar', () => {
    it('responde 503 si no hay nada indexado', async () => {
      const ia = crearIA();
      const servicio = crearServicio(ia, crearRepo());
      await expect(servicio.preguntar('hola')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(ia.embeddings).not.toHaveBeenCalled();
    });

    it('responde 503 si el proveedor no puede calcular el embedding de la pregunta', async () => {
      const ia = crearIA({
        embeddings: jest.fn().mockRejectedValue(new Error('caído')),
      });
      const servicio = crearServicio(
        ia,
        crearRepo([fragmento('indicador', 1, [1, 0])]),
      );
      await expect(servicio.preguntar('hola')).rejects.toThrow(
        'no está disponible',
      );
    });

    it('con modelo de chat arma el prompt con contexto numerado e historial reciente', async () => {
      const ia = crearIA({
        embeddings: jest.fn().mockResolvedValue([[1, 0]]),
      });
      const repo = crearRepo([
        fragmento('indicador', 1, [1, 0]),
        fragmento('indicador', 2, [0, 1]),
      ]);
      const historial: MensajeChat[] = Array.from({ length: 8 }, (_, i) => ({
        role: i % 2 ? 'assistant' : 'user',
        content: `m${i}`,
      }));
      const r = await crearServicio(ia, repo).preguntar('pobreza', historial);

      expect(r.respuesta).toBe('Respuesta del modelo [1]');
      const mensajes = ia.chat.mock.calls[0][0] as {
        role: string;
        content: string;
      }[];
      expect(mensajes[0].role).toBe('system');
      expect(mensajes.slice(1, -1).map((m) => m.content)).toEqual([
        'm2',
        'm3',
        'm4',
        'm5',
        'm6',
        'm7',
      ]);
      const ultimo = mensajes[mensajes.length - 1];
      expect(ultimo.role).toBe('user');
      expect(ultimo.content).toMatch(
        /^CONTEXTO:\n\[1\] indicador 1\n[\s\S]*\[2\] indicador 2[\s\S]*PREGUNTA: pobreza$/,
      );
    });

    it('ordena las fuentes por similitud coseno y las redondea a 3 decimales', async () => {
      const ia = crearIA({ embeddings: jest.fn().mockResolvedValue([[1, 0]]) });
      const repo = crearRepo([
        fragmento('indicador', 1, [0, 1]), // similitud 0
        fragmento('indicador', 2, [1, 1]), // 0.7071...
        fragmento('indicador', 3, [2, 0]), // 1
      ]);
      const r = await crearServicio(ia, repo).preguntar('x');
      expect(r.fuentes.map((f) => [f.origenId, f.similitud])).toEqual([
        [3, 1],
        [2, 0.707],
        [1, 0],
      ]);
    });

    it('respeta IA_TOP_K y descarta vectores de otra dimensión', async () => {
      const ia = crearIA({ embeddings: jest.fn().mockResolvedValue([[1, 0]]) });
      const repo = crearRepo([
        fragmento('indicador', 1, [1, 0]),
        fragmento('indicador', 2, [1, 0.1]),
        fragmento('indicador', 3, [1, 0.2]),
        fragmento('indicador', 4, [1, 0, 0]), // modelo anterior
      ]);
      const r = await crearServicio(ia, repo, { IA_TOP_K: 2 }).preguntar('x');
      expect(r.fuentes.map((f) => f.origenId)).toEqual([1, 2]);
    });

    it('lista una sola vez un registro que aporta varios fragmentos', async () => {
      const ia = crearIA({ embeddings: jest.fn().mockResolvedValue([[1, 0]]) });
      const repo = crearRepo([
        fragmento('indicador', 1, [1, 0], '0'),
        fragmento('indicador', 1, [1, 0.1], '1'),
        fragmento('ficha', 1, [1, 0.2]),
      ]);
      const r = await crearServicio(ia, repo).preguntar('x');
      expect(r.fuentes.map((f) => `${f.origen}:${f.origenId}`)).toEqual([
        'indicador:1',
        'ficha:1',
      ]);
    });

    it('sin modelo de chat responde directo desde el catálogo', async () => {
      const ia = crearIA({
        modeloChat: '',
        embeddings: jest.fn().mockResolvedValue([[1, 0]]),
      });
      const repo = crearRepo([fragmento('indicador', 1, [1, 0])]);
      const r = await crearServicio(ia, repo).preguntar('pobreza');
      expect(ia.chat).not.toHaveBeenCalled();
      expect(r.respuesta).toMatch(/^Según el catálogo de Fundación ARU:/);
      expect(r.respuesta).toContain('• indicador 1');
      expect(r.fuentes).toHaveLength(1);
    });

    it('si el chat falla, responde con el catálogo en lugar de un error', async () => {
      const ia = crearIA({
        embeddings: jest.fn().mockResolvedValue([[1, 0]]),
        chat: jest.fn().mockRejectedValue(new Error('timeout')),
      });
      const repo = crearRepo([fragmento('indicador', 1, [1, 0])]);
      const r = await crearServicio(ia, repo).preguntar('pobreza');
      expect(ia.chat).toHaveBeenCalledTimes(1);
      expect(r.respuesta).toMatch(/^Según el catálogo de Fundación ARU:/);
    });

    it('para usuarios anónimos excluye las consultas atendidas (origen privado)', async () => {
      const ia = crearIA({ embeddings: jest.fn().mockResolvedValue([[1, 0]]) });
      const repo = crearRepo([
        fragmento('consulta', 1, [1, 0]),
        fragmento('indicador', 2, [1, 0.5]),
      ]);
      const servicio = crearServicio(ia, repo);

      const anonimo = await servicio.preguntar('x', [], {
        incluirPrivados: false,
      });
      expect(anonimo.fuentes.map((f) => f.origen)).toEqual(['indicador']);
      const contexto = (ia.chat.mock.calls[0][0] as { content: string }[]).at(
        -1,
      )!.content;
      expect(contexto).not.toContain('consulta 1');

      const conSesion = await servicio.preguntar('x');
      expect(conSesion.fuentes.map((f) => f.origen)).toEqual([
        'consulta',
        'indicador',
      ]);
    });

    it('carga los fragmentos una vez y los mantiene en memoria', async () => {
      const ia = crearIA({ embeddings: jest.fn().mockResolvedValue([[1, 0]]) });
      const repo = crearRepo([fragmento('indicador', 1, [1, 0])]);
      const servicio = crearServicio(ia, repo);
      await servicio.preguntar('a');
      await servicio.preguntar('b');
      expect(repo.find).toHaveBeenCalledTimes(1);
    });
  });

  describe('indexar (sincronización)', () => {
    const doc = (id: number, texto = `Indicador ${id}\n- dato`) => ({
      origen: 'indicador',
      origenId: id,
      titulo: `Indicador ${id}`,
      texto,
    });

    it('la primera vez calcula embeddings de todo, en lotes de 16', async () => {
      mockDocumentos.push(...Array.from({ length: 20 }, (_, i) => doc(i + 1)));
      const ia = crearIA();
      const repo = crearRepo();
      expect(await crearServicio(ia, repo).indexar()).toBe(20);
      expect(ia.embeddings.mock.calls.map((c) => c[0].length)).toEqual([16, 4]);
      expect(repo.upsert).toHaveBeenCalledTimes(2);
      const [lote, conflicto] = repo.upsert.mock.calls[0] as unknown as [
        Fila[],
        string[],
      ];
      expect(conflicto).toEqual(['clave']);
      expect(lote[0]).toMatchObject({
        clave: 'indicador:1#0',
        origen: 'indicador',
        origenId: 1,
        huella: huella('emb-1', 'Indicador 1\n- dato'),
      });
      expect(lote[0].embedding).toEqual([
        'Indicador 1\nIndicador 1\n- dato'.length,
        1,
      ]);
    });

    it('solo vuelve a calcular los fragmentos cuyo contenido cambió', async () => {
      mockDocumentos.push(doc(1), doc(2, 'Indicador 2\n- dato NUEVO'), doc(3));
      const repo = crearRepo([
        {
          clave: 'indicador:1#0',
          huella: huella('emb-1', 'Indicador 1\n- dato'),
        },
        {
          clave: 'indicador:2#0',
          huella: huella('emb-1', 'Indicador 2\n- dato'),
        },
      ]);
      const ia = crearIA();
      expect(await crearServicio(ia, repo).indexar()).toBe(2);
      expect(ia.embeddings).toHaveBeenCalledTimes(1);
      const enviados = ia.embeddings.mock.calls[0][0];
      expect(enviados).toEqual([
        'Indicador 2\nIndicador 2\n- dato NUEVO',
        'Indicador 3\nIndicador 3\n- dato',
      ]);
    });

    it('sin cambios no llama al proveedor', async () => {
      mockDocumentos.push(doc(1));
      const repo = crearRepo([
        {
          clave: 'indicador:1#0',
          huella: huella('emb-1', 'Indicador 1\n- dato'),
        },
      ]);
      const ia = crearIA();
      expect(await crearServicio(ia, repo).indexar()).toBe(0);
      expect(ia.embeddings).not.toHaveBeenCalled();
      expect(repo.upsert).not.toHaveBeenCalled();
    });

    it('al cambiar el modelo de embeddings recalcula todo', async () => {
      mockDocumentos.push(doc(1));
      const repo = crearRepo([
        {
          clave: 'indicador:1#0',
          huella: huella('emb-1', 'Indicador 1\n- dato'),
        },
      ]);
      const ia = crearIA({ modeloEmbeddings: 'emb-2' });
      expect(await crearServicio(ia, repo).indexar()).toBe(1);
    });

    it('elimina los fragmentos de registros que ya no existen', async () => {
      mockDocumentos.push(doc(1));
      const repo = crearRepo();
      await crearServicio(crearIA(), repo).indexar();
      const [where] = repo.delete.mock.calls[0] as unknown as [
        { clave: { _type: string; _value: { _value: string[] } } },
      ];
      expect(where.clave._type).toBe('not');
      expect(where.clave._value._value).toEqual(['indicador:1#0']);
    });

    it('si ya no hay documentos vacía la tabla', async () => {
      const repo = crearRepo([{ clave: 'indicador:9#0', huella: 'x' }]);
      expect(await crearServicio(crearIA(), repo).indexar()).toBe(0);
      expect(repo.clear).toHaveBeenCalled();
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('divide documentos largos en varios fragmentos con clave #i', async () => {
      const lineas = Array.from(
        { length: 200 },
        (_, i) => `- fila ${i} ${'x'.repeat(20)}`,
      );
      mockDocumentos.push(doc(1, ['Indicador 1', ...lineas].join('\n')));
      const repo = crearRepo();
      const n = await crearServicio(crearIA(), repo).indexar();
      expect(n).toBeGreaterThan(1);
      expect([...repo.filas.keys()]).toEqual(
        Array.from({ length: n }, (_, i) => `indicador:1#${i}`),
      );
    });

    it('llamadas simultáneas comparten la misma sincronización', async () => {
      mockDocumentos.push(doc(1));
      const ia = crearIA();
      const servicio = crearServicio(ia, crearRepo());
      const [a, b] = await Promise.all([
        servicio.indexar(),
        servicio.indexar(),
      ]);
      expect(a).toBe(1);
      expect(b).toBe(1);
      expect(ia.embeddings).toHaveBeenCalledTimes(1);
    });

    it('tras indexar cambios invalida la caché usada por preguntar', async () => {
      const ia = crearIA();
      const repo = crearRepo();
      const servicio = crearServicio(ia, repo);
      mockDocumentos.push(doc(1));
      await servicio.indexar();
      await servicio.preguntar('a');
      mockDocumentos.push(doc(2));
      await servicio.indexar();
      const r = await servicio.preguntar('a');
      expect(r.fuentes.map((f) => f.origenId).sort()).toEqual([1, 2]);
    });

    it('registra el error en el estado y lo propaga', async () => {
      mockDocumentos.push(doc(1));
      const ia = crearIA({
        embeddings: jest.fn().mockRejectedValue(new Error('sin GPU')),
      });
      const repo = crearRepo();
      const servicio = crearServicio(ia, repo);
      await expect(servicio.indexar()).rejects.toThrow('sin GPU');
      const estado = await servicio.estado();
      expect(estado).toMatchObject({
        proveedor: 'falso',
        modeloChat: 'chat-1',
        modeloEmbeddings: 'emb-1',
        disponible: true,
        fragmentos: 0,
        indexando: false,
        ultimaIndexacion: null,
        ultimoError: 'sin GPU',
      });
      // Una sincronización exitosa limpia el error.
      ia.embeddings.mockResolvedValue([[1, 1]]);
      await servicio.indexar();
      const despues = await servicio.estado();
      expect(despues.ultimoError).toBeNull();
      expect(despues.ultimaIndexacion).not.toBeNull();
      expect(despues.fragmentos).toBe(1);
    });
  });

  describe('ciclo de vida', () => {
    it('indexa al arrancar y luego cada IA_REINDEXAR_MINUTOS', () => {
      jest.useFakeTimers();
      try {
        const servicio = crearServicio(crearIA(), crearRepo(), {
          IA_REINDEXAR_MINUTOS: 10,
        });
        const indexar = jest.spyOn(servicio, 'indexar').mockResolvedValue(0);
        servicio.onApplicationBootstrap();
        expect(indexar).toHaveBeenCalledTimes(1);
        jest.advanceTimersByTime(10 * 60 * 1000);
        expect(indexar).toHaveBeenCalledTimes(2);
        servicio.onApplicationShutdown();
        jest.advanceTimersByTime(60 * 60 * 1000);
        expect(indexar).toHaveBeenCalledTimes(2);
      } finally {
        jest.useRealTimers();
      }
    });

    it('con IA_REINDEXAR_MINUTOS=0 no programa reindexaciones', () => {
      jest.useFakeTimers();
      try {
        const servicio = crearServicio(crearIA(), crearRepo(), {
          IA_REINDEXAR_MINUTOS: 0,
        });
        const indexar = jest.spyOn(servicio, 'indexar').mockResolvedValue(0);
        servicio.onApplicationBootstrap();
        jest.advanceTimersByTime(24 * 60 * 60 * 1000);
        expect(indexar).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
