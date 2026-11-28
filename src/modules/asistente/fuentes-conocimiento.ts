import { DataSource } from 'typeorm';

/** Documento listo para indexar: un registro del sistema convertido en texto. */
export interface DocumentoConocimiento {
  origen: string;
  origenId: number;
  titulo: string;
  texto: string;
}

/**
 * Una fuente de conocimiento produce documentos a partir de la base de datos.
 * Para que el asistente aprenda de otra parte del sistema basta con añadir una
 * función a `FUENTES_CONOCIMIENTO`.
 */
export type FuenteConocimiento = (
  db: DataSource,
) => Promise<DocumentoConocimiento[]>;

const lineas = (...partes: (string | null | undefined | false)[]): string =>
  partes.filter(Boolean).join('\n');

/** Años más recientes de cada indicador que se incluyen como contexto. */
const MAX_YEARS = 15;

/** Desagregaciones de nivel nacional: van primero y resumen el indicador. */
const NACIONAL = /^(bolivia|nacional|total)$/i;

/** Orden de las desagregaciones dentro de un año: nacional, área, el resto. */
function rango(desagregacion: string): number {
  if (NACIONAL.test(desagregacion)) return 0;
  if (/^(urbana|rural)$/i.test(desagregacion)) return 1;
  return 2;
}

const indicadores: FuenteConocimiento = async (db) => {
  const filas: {
    id: number;
    indicador: string;
    codigo: string | null;
    unidad: string | null;
    descripcion: string | null;
    temas: string | null;
  }[] = await db.query(`
    SELECT i.id, i.indicador, i.codigo, i.unidad, i.descripcion,
           string_agg(DISTINCT t.tema || ' (' || c.categoria || ')', ', ') AS temas
    FROM indicador i
    LEFT JOIN indicador_tema it ON it.indicador_id = i.id AND it."deletedAt" IS NULL
    LEFT JOIN tema t ON t.id = it.tema_id AND t."deletedAt" IS NULL
    LEFT JOIN categoria c ON c.id = t.categoria_id
    WHERE i."deletedAt" IS NULL
    GROUP BY i.id`);

  const valores: {
    indicador_id: number;
    year: number;
    desagregacion: string | null;
    fuente: string | null;
    valor: string;
  }[] = await db.query(`
    SELECT f.indicador_id, y.year, d.desagregacion, fu.fuente, f.valor
    FROM filtro f
    JOIN year y ON y.id = f.year_id
    LEFT JOIN desegregacion d ON d.id = f.desegregacion_id
    LEFT JOIN fuente fu ON fu.id = f.fuente_id
    WHERE f."deletedAt" IS NULL AND f.valor IS NOT NULL
    ORDER BY f.indicador_id, y.year DESC, d.desagregacion`);

  // indicador -> año -> valores; y las fuentes de cada indicador.
  const porIndicador = new Map<
    number,
    {
      years: Map<number, { nombre: string; valor: number }[]>;
      fuentes: Set<string>;
    }
  >();
  for (const v of valores) {
    let datos = porIndicador.get(v.indicador_id);
    if (!datos) {
      datos = { years: new Map(), fuentes: new Set() };
      porIndicador.set(v.indicador_id, datos);
    }
    if (v.fuente) datos.fuentes.add(v.fuente);
    const lista = datos.years.get(v.year) ?? [];
    lista.push({ nombre: v.desagregacion || 'Total', valor: Number(v.valor) });
    datos.years.set(v.year, lista);
  }

  return filas.map((i) => {
    const datos = porIndicador.get(i.id);
    const unidad = i.unidad ? ` ${i.unidad}` : '';
    const years = [...(datos?.years.entries() ?? [])]
      .sort(([a], [b]) => b - a)
      .slice(0, MAX_YEARS);

    const tabla = years.map(([year, lista]) => {
      const orden = [...lista].sort(
        (a, b) =>
          rango(a.nombre) - rango(b.nombre) || a.nombre.localeCompare(b.nombre),
      );
      return `- ${year}: ${orden.map((d) => `${d.nombre} ${d.valor}`).join('; ')}`;
    });

    // El último dato nacional va en la primera línea, que se repite en cada fragmento.
    let ultimo = '';
    for (const [year, lista] of years) {
      const nacional =
        lista.find((d) => NACIONAL.test(d.nombre)) ??
        (lista.length === 1 ? lista[0] : undefined);
      if (nacional) {
        ultimo = ` — último dato nacional (${year}): ${nacional.valor}${unidad}`;
        break;
      }
    }

    return {
      origen: 'indicador',
      origenId: i.id,
      titulo: i.indicador,
      texto: lineas(
        `Indicador: ${i.indicador}${i.codigo ? ` (código ${i.codigo})` : ''}${ultimo}`,
        i.unidad && `Unidad: ${i.unidad}`,
        i.temas && `Temas: ${i.temas}`,
        !!datos?.fuentes.size &&
          `Fuente de los datos: ${[...datos.fuentes].join(', ')}`,
        i.descripcion && `Descripción: ${i.descripcion}`,
        tabla.length > 0 &&
          `Valores por año (del más reciente al más antiguo):\n${tabla.join('\n')}`,
      ),
    };
  });
};

const fichas: FuenteConocimiento = async (db) => {
  const filas: {
    id: number;
    titulo: string;
    descripcion: string | null;
    metodologia: string | null;
    fuente_datos: string | null;
    periodicidad: string | null;
    fuentes: string | null;
  }[] = await db.query(`
    SELECT fm.id, fm.titulo, fm.descripcion, fm.metodologia, fm.fuente_datos,
           fm.periodicidad, string_agg(DISTINCT fu.fuente, ', ') AS fuentes
    FROM ficha_metodologica fm
    LEFT JOIN ficha_fuente ff ON ff.ficha_metodologica_id = fm.id AND ff."deletedAt" IS NULL
    LEFT JOIN fuente fu ON fu.id = ff.fuente_id
    WHERE fm."deletedAt" IS NULL
    GROUP BY fm.id`);
  return filas.map((f) => ({
    origen: 'ficha',
    origenId: f.id,
    titulo: f.titulo,
    texto: lineas(
      `Ficha metodológica: ${f.titulo}`,
      f.descripcion && `Descripción: ${f.descripcion}`,
      f.metodologia && `Metodología: ${f.metodologia}`,
      f.fuente_datos && `Fuente de datos: ${f.fuente_datos}`,
      f.periodicidad && `Periodicidad: ${f.periodicidad}`,
      f.fuentes && `Fuentes asociadas: ${f.fuentes}`,
    ),
  }));
};

const fuentes: FuenteConocimiento = async (db) => {
  const filas: {
    id: number;
    fuente: string;
    nombre_completo: string | null;
    url: string | null;
    years: string | null;
  }[] = await db.query(`
    SELECT fu.id, fu.fuente, fu.nombre_completo, fu.url,
           string_agg(DISTINCT y.year::text, ', ') AS years
    FROM fuente fu
    LEFT JOIN fuente_year fy ON fy.fuente_id = fu.id AND fy."deletedAt" IS NULL
    LEFT JOIN year y ON y.id = fy.year_id
    WHERE fu."deletedAt" IS NULL
    GROUP BY fu.id`);
  return filas.map((f) => ({
    origen: 'fuente',
    origenId: f.id,
    titulo: f.nombre_completo || f.fuente,
    texto: lineas(
      `Fuente de datos: ${f.fuente}${f.nombre_completo ? ` — ${f.nombre_completo}` : ''}`,
      f.url && `Sitio: ${f.url}`,
      f.years && `Años disponibles: ${f.years}`,
    ),
  }));
};

/**
 * Consultas complejas ya respondidas. Solo se indexa la pregunta y la respuesta:
 * nunca datos del solicitante (nombre, correo, código de ticket).
 */
const consultasResueltas: FuenteConocimiento = async (db) => {
  const filas: {
    id: number;
    consulta: string;
    categoria: string | null;
    respuestas: string | null;
  }[] = await db.query(`
    SELECT cc.id, cc.consulta, c.categoria,
           string_agg(r.detalle, E'\\n' ORDER BY r."createdAt") AS respuestas
    FROM consulta_compleja cc
    LEFT JOIN categoria c ON c.id = cc.categoria_id
    JOIN respuesta_consulta_compleja r ON r.consulta_compleja_id = cc.id
         AND r."deletedAt" IS NULL AND r.detalle IS NOT NULL AND r.detalle <> ''
    WHERE cc."deletedAt" IS NULL AND cc.estado = 'respondida'
    GROUP BY cc.id, c.categoria`);
  return filas.map((c) => ({
    origen: 'consulta',
    origenId: c.id,
    titulo: c.consulta.slice(0, 120),
    texto: lineas(
      `Consulta atendida anteriormente${c.categoria ? ` (categoría ${c.categoria})` : ''}: ${c.consulta}`,
      c.respuestas && `Respuesta del equipo de investigación: ${c.respuestas}`,
    ),
  }));
};

export const FUENTES_CONOCIMIENTO: FuenteConocimiento[] = [
  indicadores,
  fichas,
  fuentes,
  consultasResueltas,
];
