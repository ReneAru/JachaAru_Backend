import { DataSource } from 'typeorm';
import {
  FUENTES_CONOCIMIENTO,
  consultasResueltas,
  fichas,
  fuentes,
  indicadores,
  rango,
  tendencias,
} from './fuentes-conocimiento';

/** DataSource falso que devuelve, en orden, el resultado de cada consulta. */
const db = (...resultados: unknown[][]) => {
  const query = jest.fn();
  for (const r of resultados) query.mockResolvedValueOnce(r);
  return { db: { query } as unknown as DataSource, query };
};

describe('rango', () => {
  it('ordena nacional, luego área urbana/rural y después el resto', () => {
    expect(rango('Bolivia')).toBe(0);
    expect(rango('NACIONAL')).toBe(0);
    expect(rango('Total')).toBe(0);
    expect(rango('Urbana')).toBe(1);
    expect(rango('rural')).toBe(1);
    expect(rango('La Paz')).toBe(2);
    expect(rango('Bolivia urbana')).toBe(2);
  });
});

describe('tendencias', () => {
  const v = (nombre: string, valor: number) => ({ nombre, valor });

  it('describe subida, bajada, máximo y mínimo; en % usa "puntos"', () => {
    const [linea] = tendencias(
      [
        [2022, [v('Bolivia', 36.4)]],
        [2021, [v('Bolivia', 39)]],
        [2015, [v('Bolivia', 30)]],
      ],
      ' %',
    );
    expect(linea).toBe(
      '- Bolivia: subió de 30 (2015) a 36.4 (2022), +6.4 puntos. ' +
        'Último cambio 2021→2022: bajó -2.6 puntos. ' +
        'Máximo 39 (2021), mínimo 30 (2015).',
    );
  });

  it('sin unidad porcentual no agrega "puntos"', () => {
    const [linea] = tendencias(
      [
        [2021, [v('Total', 80)]],
        [2020, [v('Total', 100)]],
      ],
      ' Bs',
    );
    expect(linea).toContain('bajó de 100 (2020) a 80 (2021), -20.');
    expect(linea).not.toContain('puntos');
  });

  it('un cambio de hasta 1 % del valor inicial se considera estable', () => {
    const [linea] = tendencias(
      [
        [2021, [v('Bolivia', 100.9)]],
        [2020, [v('Bolivia', 100)]],
      ],
      '',
    );
    expect(linea).toMatch(/^- Bolivia: se mantuvo de 100 \(2020\)/);
    expect(linea).toContain('Último cambio 2020→2021: se mantuvo +0.9.');
  });

  it('redondea los cambios a dos decimales', () => {
    const [linea] = tendencias(
      [
        [2021, [v('Bolivia', 0.3)]],
        [2020, [v('Bolivia', 0.1)]],
      ],
      '',
    );
    expect(linea).toContain('+0.2.');
  });

  it('omite las series de un solo año y ordena nacional, área y alfabético', () => {
    const lineas = tendencias(
      [
        [2021, [v('Potosí', 1), v('Rural', 2), v('Bolivia', 3), v('Beni', 4)]],
        [2020, [v('Potosí', 2), v('Rural', 3), v('Bolivia', 4)]],
      ],
      '',
    );
    expect(lineas.map((l) => l.split(':')[0])).toEqual([
      '- Bolivia',
      '- Rural',
      '- Potosí',
    ]);
  });
});

describe('fuente "indicadores"', () => {
  const fila = {
    id: 1,
    indicador: 'Tasa de pobreza',
    codigo: 'POB01',
    unidad: '%',
    descripcion: 'Personas bajo la línea de pobreza.',
    temas: 'Pobreza (Social)',
  };
  const valor = (
    year: number,
    desagregacion: string | null,
    valor: string,
    fuente: string | null = 'INE',
  ) => ({ indicador_id: 1, year, desagregacion, fuente, valor });

  it('arma el documento con último dato, unidad, temas, fuentes, tendencias, descripción y tabla', async () => {
    const { db: base } = db(
      [fila],
      [
        valor(2022, 'Urbana', '30'),
        valor(2022, 'Bolivia', '36.4'),
        valor(2021, 'Bolivia', '39', 'UDAPE'),
        valor(2021, 'Urbana', '31'),
      ],
    );
    const [doc] = await indicadores(base);
    expect(doc).toMatchObject({
      origen: 'indicador',
      origenId: 1,
      titulo: 'Tasa de pobreza',
    });
    expect(doc.texto.split('\n')).toEqual([
      'Indicador: Tasa de pobreza (código POB01) — último dato nacional (2022): 36.4 %; respecto a 2021 (39 %) BAJÓ',
      'Unidad: %',
      'Temas: Pobreza (Social)',
      'Fuente de los datos: INE, UDAPE',
      'Tendencias (calculadas por el sistema, usar tal cual):',
      '- Bolivia: bajó de 39 (2021) a 36.4 (2022), -2.6 puntos. Último cambio 2021→2022: bajó -2.6 puntos. Máximo 39 (2021), mínimo 36.4 (2022).',
      '- Urbana: bajó de 31 (2021) a 30 (2022), -1 puntos. Último cambio 2021→2022: bajó -1 puntos. Máximo 31 (2021), mínimo 30 (2022).',
      'Descripción: Personas bajo la línea de pobreza.',
      'Valores por año (del más reciente al más antiguo):',
      '- 2022: Bolivia 36.4; Urbana 30',
      '- 2021: Bolivia 39; Urbana 31',
    ]);
  });

  it('marca SUBIÓ o "se mantuvo" según el cambio nacional', async () => {
    const sube = await indicadores(
      db([fila], [valor(2022, 'Bolivia', '40'), valor(2021, 'Bolivia', '36')])
        .db,
    );
    expect(sube[0].texto.split('\n')[0]).toMatch(/\(36 %\) SUBIÓ$/);
    const estable = await indicadores(
      db([fila], [valor(2022, 'Bolivia', '40.2'), valor(2021, 'Bolivia', '40')])
        .db,
    );
    expect(estable[0].texto.split('\n')[0]).toMatch(/\(40 %\) se mantuvo$/);
  });

  it('sin desagregación nacional usa el único valor del año; sin nombre lo llama Total', async () => {
    const { db: base } = db(
      [{ ...fila, unidad: null }],
      [valor(2020, null, '5')],
    );
    const [doc] = await indicadores(base);
    expect(doc.texto).toContain('último dato nacional (2020): 5');
    expect(doc.texto).toContain('- 2020: Total 5');
    expect(doc.texto).not.toContain('Unidad:');
    // Un solo año: no hay tendencia ni comparación.
    expect(doc.texto).not.toContain('Tendencias');
    expect(doc.texto).not.toContain('respecto a');
  });

  it('con varias desagregaciones y ninguna nacional no inventa un dato nacional', async () => {
    const { db: base } = db(
      [fila],
      [valor(2020, 'La Paz', '1'), valor(2020, 'Oruro', '2')],
    );
    const [doc] = await indicadores(base);
    expect(doc.texto).not.toContain('último dato nacional');
  });

  it('incluye solo los 15 años más recientes', async () => {
    const valores = Array.from({ length: 20 }, (_, i) =>
      valor(2001 + i, 'Bolivia', String(i)),
    );
    const [doc] = await indicadores(db([fila], valores).db);
    const filas = doc.texto.split('\n').filter((l) => /^- \d{4}:/.test(l));
    expect(filas).toHaveLength(15);
    expect(filas[0]).toMatch(/^- 2020:/);
    expect(filas[14]).toMatch(/^- 2006:/);
  });

  it('un indicador sin valores solo lleva sus datos descriptivos', async () => {
    const { db: base } = db([{ ...fila, codigo: null, temas: null }], []);
    const [doc] = await indicadores(base);
    expect(doc.texto.split('\n')).toEqual([
      'Indicador: Tasa de pobreza',
      'Unidad: %',
      'Descripción: Personas bajo la línea de pobreza.',
    ]);
  });
});

describe('otras fuentes de conocimiento', () => {
  it('fichas metodológicas', async () => {
    const [doc] = await fichas(
      db([
        {
          id: 4,
          titulo: 'Pobreza',
          descripcion: 'D',
          metodologia: null,
          fuente_datos: 'EH',
          periodicidad: 'Anual',
          fuentes: 'INE',
        },
      ]).db,
    );
    expect(doc).toEqual({
      origen: 'ficha',
      origenId: 4,
      titulo: 'Pobreza',
      texto:
        'Ficha metodológica: Pobreza\nDescripción: D\nFuente de datos: EH\nPeriodicidad: Anual\nFuentes asociadas: INE',
    });
  });

  it('fuentes de datos: el título usa el nombre completo si existe', async () => {
    const docs = await fuentes(
      db([
        {
          id: 1,
          fuente: 'INE',
          nombre_completo: 'Instituto Nacional de Estadística',
          url: 'https://ine.gob.bo',
          years: '2020, 2021',
        },
        { id: 2, fuente: 'EH', nombre_completo: null, url: null, years: null },
      ]).db,
    );
    expect(docs[0].titulo).toBe('Instituto Nacional de Estadística');
    expect(docs[0].texto).toBe(
      'Fuente de datos: INE — Instituto Nacional de Estadística\nSitio: https://ine.gob.bo\nAños disponibles: 2020, 2021',
    );
    expect(docs[1]).toMatchObject({
      titulo: 'EH',
      texto: 'Fuente de datos: EH',
    });
  });

  it('consultas resueltas: solo pregunta y respuesta, sin datos del solicitante', async () => {
    const { db: base, query } = db([
      {
        id: 9,
        consulta: 'q'.repeat(200),
        categoria: 'Empleo',
        respuestas: 'Respuesta A\nRespuesta B',
      },
    ]);
    const [doc] = await consultasResueltas(base);
    expect(doc.origen).toBe('consulta');
    expect(doc.titulo).toHaveLength(120);
    expect(doc.texto).toContain('(categoría Empleo)');
    expect(doc.texto).toContain(
      'Respuesta del equipo de investigación: Respuesta A\nRespuesta B',
    );
    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain("cc.estado = 'respondida'");
    expect(sql).not.toMatch(/usuario|mail|codigo/i);
  });

  it('FUENTES_CONOCIMIENTO registra las cuatro fuentes', () => {
    expect(FUENTES_CONOCIMIENTO).toEqual([
      indicadores,
      fichas,
      fuentes,
      consultasResueltas,
    ]);
  });
});
