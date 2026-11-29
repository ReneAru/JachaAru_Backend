import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { VencimientosService } from './vencimientos.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

type Fila = {
  id: number;
  codigo: string | null;
  usuario_id: number;
  investigador_id: number | null;
  fecha_compromiso: string;
};

/**
 * Simula la base: el UPDATE ... RETURNING devuelve los tickets que se marcan
 * por primera vez; los colaboradores se consultan por ticket.
 */
function crearBase(
  vencidas: Record<string, Fila[] | [Fila[], number]>,
  colaboradores: Record<number, number[]> = {},
) {
  return jest.fn((sql: string, params?: unknown[]) => {
    if (sql.includes('UPDATE')) {
      const tabla = /UPDATE "(\w+)"/.exec(sql)![1];
      return Promise.resolve(vencidas[tabla] ?? []);
    }
    if (sql.includes('FROM colaborador_consulta')) {
      const id = params![1] as number;
      return Promise.resolve(
        (colaboradores[id] ?? []).map((investigador_id) => ({
          investigador_id,
        })),
      );
    }
    return Promise.resolve([]);
  });
}

describe('VencimientosService', () => {
  let notificaciones: {
    avisarInvestigador: jest.Mock;
    avisarUsuario: jest.Mock;
  };

  beforeEach(() => {
    notificaciones = {
      avisarInvestigador: jest.fn(),
      avisarUsuario: jest.fn(),
    };
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  const crear = (query: jest.Mock) =>
    new VencimientosService(
      { query } as unknown as DataSource,
      notificaciones as unknown as NotificacionesService,
    );

  it('marca como avisados solo los tickets abiertos, vencidos y no notificados', async () => {
    const query = crearBase({});
    expect(await crear(query).revisar()).toBe(0);
    const updates = query.mock.calls
      .map(([sql]) => sql)
      .filter((sql) => sql.includes('UPDATE'));
    expect(updates).toHaveLength(2);
    for (const sql of updates) {
      expect(sql).toContain("estado IN ('pendiente', 'en_proceso')");
      expect(sql).toContain('fecha_compromiso < current_date');
      expect(sql).toContain('alerta_vencida = false');
      expect(sql).toContain('SET alerta_vencida = true');
      expect(sql).toContain('"deletedAt" IS NULL');
    }
    expect(notificaciones.avisarUsuario).not.toHaveBeenCalled();
  });

  it('notifica al responsable, a los colaboradores y al solicitante, y registra el evento', async () => {
    const query = crearBase(
      {
        consulta_compleja: [
          {
            id: 10,
            codigo: 'JA-2026-0010',
            usuario_id: 4,
            investigador_id: 2,
            fecha_compromiso: '2026-01-01',
          },
        ],
      },
      { 10: [5, 6] },
    );
    expect(await crear(query).revisar()).toBe(1);

    const insert = query.mock.calls.find(([sql]) =>
      sql.includes('INSERT INTO evento_consulta'),
    )!;
    expect(insert[1]).toEqual(['complejas', 10, 'Venció el 2026-01-01']);

    expect(
      notificaciones.avisarInvestigador.mock.calls.map((c) => c[0]),
    ).toEqual([2, 5, 6]);
    expect(notificaciones.avisarInvestigador).toHaveBeenCalledWith(
      2,
      'Ticket JA-2026-0010 vencido',
      expect.stringContaining('superó la fecha comprometida (2026-01-01)'),
      'complejas',
      10,
    );
    expect(notificaciones.avisarUsuario).toHaveBeenCalledWith(
      4,
      'Ticket JA-2026-0010: plazo vencido',
      expect.stringContaining('El equipo de investigación ya fue notificado.'),
      'complejas',
      10,
    );
  });

  it('sin código ni responsable usa #id y avisa solo al solicitante', async () => {
    const query = crearBase({
      consulta_filtro: [
        {
          id: 3,
          codigo: null,
          usuario_id: 8,
          investigador_id: null,
          fecha_compromiso: '2026-02-02',
        },
      ],
    });
    expect(await crear(query).revisar()).toBe(1);
    expect(notificaciones.avisarInvestigador).not.toHaveBeenCalled();
    expect(notificaciones.avisarUsuario).toHaveBeenCalledWith(
      8,
      'Ticket #3: plazo vencido',
      expect.any(String),
      'filtros',
      3,
    );
  });

  it('acepta el formato [filas, afectadas] del driver de Postgres para UPDATE', async () => {
    const fila: Fila = {
      id: 1,
      codigo: null,
      usuario_id: 1,
      investigador_id: 1,
      fecha_compromiso: '2026-01-01',
    };
    const query = crearBase({
      consulta_filtro: [[fila], 1],
      consulta_compleja: [[{ ...fila, id: 2 }], 1],
    });
    expect(await crear(query).revisar()).toBe(2);
    expect(notificaciones.avisarUsuario).toHaveBeenCalledTimes(2);
  });

  it('avisa una sola vez: en la segunda revisión el UPDATE ya no devuelve el ticket', async () => {
    const pendientes: Fila[] = [
      {
        id: 1,
        codigo: 'JA-1',
        usuario_id: 1,
        investigador_id: 2,
        fecha_compromiso: '2026-01-01',
      },
    ];
    const query = jest.fn((sql: string) => {
      if (sql.includes('UPDATE "consulta_filtro"')) {
        // Primera vez devuelve el ticket; luego alerta_vencida = true lo excluye.
        return Promise.resolve(pendientes.splice(0));
      }
      return Promise.resolve([]);
    });
    const servicio = crear(query);
    expect(await servicio.revisar()).toBe(1);
    expect(await servicio.revisar()).toBe(0);
    expect(notificaciones.avisarUsuario).toHaveBeenCalledTimes(1);
  });

  it('si la base falla no lanza: registra el error y devuelve lo procesado', async () => {
    const query = jest.fn().mockRejectedValue(new Error('sin conexión'));
    const warn = jest.spyOn(Logger.prototype, 'warn');
    await expect(crear(query).revisar()).resolves.toBe(0);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('sin conexión'));
  });

  it('programa la revisión horaria al arrancar y la detiene al apagar', () => {
    jest.useFakeTimers();
    try {
      const query = crearBase({});
      const servicio = crear(query);
      const revisar = jest.spyOn(servicio, 'revisar');
      servicio.onApplicationBootstrap();
      expect(revisar).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(60 * 60 * 1000);
      expect(revisar).toHaveBeenCalledTimes(2);
      servicio.onApplicationShutdown();
      jest.advanceTimersByTime(3 * 60 * 60 * 1000);
      expect(revisar).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
