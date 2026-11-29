import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import { EstadoConsulta } from '../../entities/consulta-estado';
import { Prioridad } from '../../entities/ticket';
import { ConsultaCompleja } from '../../entities/consulta-compleja.entity';
import { ConsultaRapida } from '../../entities/consulta-rapida.entity';
import { ConsultaFiltro } from '../../entities/consulta-filtro.entity';
import { Filtro } from '../../entities/filtro.entity';
import { Categoria } from '../../entities/categoria.entity';
import { Investigador } from '../../entities/investigador.entity';
import { MensajeConsulta } from '../../entities/mensaje-consulta.entity';
import { ColaboradorConsulta } from '../../entities/colaborador-consulta.entity';
import { EventoConsulta } from '../../entities/evento-consulta.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { AsignacionService } from './asignacion.service';
import { ConsultaComplejaService } from './consulta-compleja.service';
import { ConsultaFiltroService } from './consulta-filtro.service';
import { ConsultaRapidaService } from './consulta-rapida.service';

// ------------------------------------------------------------------ actores

const admin: AuthUser = {
  id: 1,
  mail: 'a@x',
  rol: Rol.ADMIN,
  investigadorId: null,
};
const solicitante: AuthUser = {
  id: 10,
  mail: 's@x',
  rol: Rol.USUARIO,
  investigadorId: null,
};
const otroUsuario: AuthUser = {
  id: 11,
  mail: 'o@x',
  rol: Rol.USUARIO,
  investigadorId: null,
};
const responsable: AuthUser = {
  id: 20,
  mail: 'r@x',
  rol: Rol.INVESTIGADOR,
  investigadorId: 2,
};
const colaborador: AuthUser = {
  id: 21,
  mail: 'c@x',
  rol: Rol.INVESTIGADOR,
  investigadorId: 3,
};
const ajeno: AuthUser = {
  id: 22,
  mail: 'j@x',
  rol: Rol.INVESTIGADOR,
  investigadorId: 4,
};

const INVESTIGADORES: Record<number, { nombre: string; apellido: string }> = {
  2: { nombre: 'Ana', apellido: 'Quispe' },
  3: { nombre: 'Luis', apellido: 'Mamani' },
  5: { nombre: 'Eva', apellido: 'Choque' },
};

// ------------------------------------------------------------------ dobles

type Registro = Record<string, any> & { id: number };

/** Repositorio en memoria con lo que usa ConsultaBaseService. */
function repoEnMemoria(inicial: Registro[] = [], relaciones: object = {}) {
  const filas = new Map<number, Registro>(inicial.map((f) => [f.id, { ...f }]));
  let siguiente = 100;
  return {
    filas,
    find: jest.fn(() => Promise.resolve([...filas.values()])),
    findOne: jest.fn(({ where }: { where: { id: number } }) =>
      Promise.resolve(
        filas.has(where.id) ? { ...relaciones, ...filas.get(where.id)! } : null,
      ),
    ),
    create: jest.fn((d: object) => ({ ...d })),
    save: jest.fn((d: Registro) => {
      const id = d.id ?? siguiente++;
      const fila = { ...d, id };
      filas.set(id, fila);
      return Promise.resolve(fila);
    }),
    update: jest.fn((id: number, cambios: object) => {
      if (filas.has(id)) Object.assign(filas.get(id)!, cambios);
      return Promise.resolve({ affected: filas.has(id) ? 1 : 0 });
    }),
    softDelete: jest.fn((id: number) =>
      Promise.resolve({ affected: filas.delete(id) ? 1 : 0 }),
    ),
  };
}

function crearEntorno(
  colaboraciones: { consultaId: number; investigadorId: number }[] = [],
) {
  const eventos: Registro[] = [];
  const colaboradores = [...colaboraciones];
  const repos = new Map<unknown, any>();

  repos.set(EventoConsulta, {
    insert: jest.fn((e: Registro) => {
      eventos.push(e);
      return Promise.resolve();
    }),
    find: jest.fn(() =>
      Promise.resolve(
        eventos.map((e, i) => ({
          ...e,
          id: i + 1,
          createdAt: new Date(0),
          actor: e.actorId ? { nombres: 'Nom', apellidos: 'Ape' } : null,
        })),
      ),
    ),
  });
  repos.set(ColaboradorConsulta, {
    find: jest.fn(({ where }: { where: Record<string, number> }) =>
      Promise.resolve(
        colaboradores
          .filter(
            (c) =>
              (where.consultaId === undefined ||
                c.consultaId === where.consultaId) &&
              (where.investigadorId === undefined ||
                c.investigadorId === where.investigadorId),
          )
          .map((c) => ({
            ...c,
            investigador: {
              ...INVESTIGADORES[c.investigadorId],
              especialidad: 'X',
            },
          })),
      ),
    ),
    exists: jest.fn(({ where }: { where: Record<string, number> }) =>
      Promise.resolve(
        colaboradores.some(
          (c) =>
            c.consultaId === where.consultaId &&
            c.investigadorId === where.investigadorId,
        ),
      ),
    ),
    insert: jest.fn((c: { consultaId: number; investigadorId: number }) => {
      colaboradores.push(c);
      return Promise.resolve();
    }),
    delete: jest.fn(
      ({ consultaId, investigadorId }: Record<string, number>) => {
        const i = colaboradores.findIndex(
          (c) =>
            c.consultaId === consultaId && c.investigadorId === investigadorId,
        );
        if (i >= 0) colaboradores.splice(i, 1);
        return Promise.resolve({ affected: i >= 0 ? 1 : 0 });
      },
    ),
  });
  repos.set(Investigador, {
    findOne: jest.fn(({ where }: { where: { id: number } }) =>
      Promise.resolve(
        INVESTIGADORES[where.id]
          ? { id: where.id, ...INVESTIGADORES[where.id] }
          : null,
      ),
    ),
  });
  const mensajes: Registro[] = [];
  repos.set(MensajeConsulta, {
    create: jest.fn((m: object) => ({ ...m })),
    save: jest.fn((m: Registro) => {
      const fila = { ...m, id: mensajes.length + 1 };
      mensajes.push(fila);
      return Promise.resolve(fila);
    }),
    findOneOrFail: jest.fn(({ where }: { where: { id: number } }) =>
      Promise.resolve(mensajes.find((m) => m.id === where.id)),
    ),
    find: jest.fn(() => Promise.resolve(mensajes)),
  });

  const dataSource = {
    getRepository: (entidad: unknown) => repos.get(entidad),
    query: jest.fn(() => Promise.resolve([{ n: '42' }])),
  };
  const notificaciones = {
    consultaAsignada: jest.fn(),
    consultaRespondida: jest.fn(),
    avisarInvestigador: jest.fn(),
    avisarUsuario: jest.fn(),
  };
  return { eventos, colaboradores, repos, dataSource, notificaciones };
}

const ticket = (extra: Partial<Registro> = {}): Registro => ({
  id: 5,
  codigo: 'JA-2026-0005',
  consulta: '¿Cuál es la tasa de empleo informal?',
  usuarioId: solicitante.id,
  investigadorId: 2,
  estado: EstadoConsulta.PENDIENTE,
  prioridad: Prioridad.MEDIA,
  fechaCompromiso: null,
  startDate: '2026-01-01',
  endDate: null,
  usuario: { nombres: 'Sol', apellidos: 'Icitante' },
  ...extra,
});

function crearCompleja(
  inicial: Registro[] = [ticket()],
  opciones: {
    colaboraciones?: { consultaId: number; investigadorId: number }[];
    categoriaExiste?: boolean;
    investigadorExiste?: boolean;
    asignado?: number | null;
  } = {},
) {
  const entorno = crearEntorno(
    opciones.colaboraciones ?? [{ consultaId: 5, investigadorId: 3 }],
  );
  // findOneFor carga la relación con el solicitante (usada en el resumen).
  const repo = repoEnMemoria(inicial, {
    usuario: { nombres: 'Sol', apellidos: 'Icitante' },
  });
  const respuestaRepo = repoEnMemoria();
  const categoriaRepo = {
    exists: jest.fn().mockResolvedValue(opciones.categoriaExiste ?? true),
  };
  const investigadorRepo = {
    exists: jest.fn().mockResolvedValue(opciones.investigadorExiste ?? true),
  };
  const asignacion = {
    investigadorParaCategoria: jest
      .fn()
      .mockResolvedValue(
        opciones.asignado === undefined ? 2 : opciones.asignado,
      ),
  };
  const servicio = new ConsultaComplejaService(
    repo as unknown as Repository<ConsultaCompleja>,
    respuestaRepo as unknown as Repository<any>,
    categoriaRepo as unknown as Repository<Categoria>,
    investigadorRepo as unknown as Repository<Investigador>,
    asignacion as unknown as AsignacionService,
    entorno.notificaciones as unknown as NotificacionesService,
    entorno.dataSource as unknown as DataSource,
  );
  return { servicio, repo, respuestaRepo, asignacion, ...entorno };
}

// ------------------------------------------------------------------ pruebas

describe('ConsultaBaseService (a través de ConsultaComplejaService)', () => {
  describe('acceso a un ticket', () => {
    it('404 si no existe', async () => {
      const { servicio } = crearCompleja();
      await expect(servicio.findOneFor(999, admin)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it.each([
      ['administrador', admin],
      ['solicitante', solicitante],
      ['investigador responsable', responsable],
      ['investigador colaborador', colaborador],
    ])('%s puede verlo', async (_n, user) => {
      const { servicio } = crearCompleja();
      await expect(servicio.findOneFor(5, user)).resolves.toMatchObject({
        id: 5,
      });
    });

    it.each([
      ['otro usuario', otroUsuario],
      ['investigador ajeno al ticket', ajeno],
    ])('%s recibe 403', async (_n, user) => {
      const { servicio } = crearCompleja();
      await expect(servicio.findOneFor(5, user)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('listados según el rol', () => {
    const where = (repo: ReturnType<typeof repoEnMemoria>) =>
      (repo.find.mock.calls[0] as any)[0].where as Record<string, unknown>[];

    it('administrador ve todo (filtrable por estado)', async () => {
      const { servicio, repo } = crearCompleja();
      await servicio.findAllFor(admin, EstadoConsulta.PENDIENTE);
      expect(where(repo)).toEqual([{ estado: EstadoConsulta.PENDIENTE }]);
    });

    it('usuario ve solo las suyas', async () => {
      const { servicio, repo } = crearCompleja();
      await servicio.findAllFor(solicitante);
      expect(where(repo)).toEqual([{ usuarioId: solicitante.id }]);
    });

    it('investigador ve las propias, las asignadas y en las que colabora', async () => {
      const { servicio, repo } = crearCompleja();
      await servicio.findAllFor(colaborador);
      const w = where(repo);
      expect(w.slice(0, 2)).toEqual([
        { usuarioId: colaborador.id },
        { investigadorId: 3 },
      ]);
      expect((w[2].id as { _type: string; _value: number[] })._value).toEqual([
        5,
      ]);
    });

    it('investigador sin colaboraciones no agrega la condición vacía', async () => {
      const { servicio, repo } = crearCompleja();
      await servicio.findAllFor(ajeno);
      expect(where(repo)).toHaveLength(2);
    });

    it('countByEstado cuenta por estado y los vencidos', async () => {
      const { servicio } = crearCompleja([
        ticket({ id: 1, vencida: true }),
        ticket({ id: 2, estado: EstadoConsulta.EN_PROCESO, vencida: true }),
        ticket({ id: 3, estado: EstadoConsulta.RESPONDIDA }),
      ]);
      expect(await servicio.countByEstado(admin)).toEqual({
        pendiente: 1,
        en_proceso: 1,
        respondida: 1,
        cancelada: 0,
        vencidas: 2,
      });
    });
  });

  describe('update (gestión del ticket)', () => {
    it('el solicitante no puede gestionar su ticket', async () => {
      const { servicio } = crearCompleja();
      await expect(
        servicio.update(5, { estado: EstadoConsulta.EN_PROCESO }, solicitante),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('un investigador no puede reasignar', async () => {
      const { servicio } = crearCompleja();
      await expect(
        servicio.update(5, { investigadorId: 3 }, responsable),
      ).rejects.toThrow('Solo un administrador puede reasignar');
    });

    it('el colaborador cambia estado y prioridad; queda en el historial', async () => {
      const { servicio, repo, eventos } = crearCompleja();
      const r = await servicio.update(
        5,
        { estado: EstadoConsulta.EN_PROCESO, prioridad: Prioridad.ALTA },
        colaborador,
      );
      expect(repo.update).toHaveBeenCalledWith(5, {
        estado: EstadoConsulta.EN_PROCESO,
        prioridad: Prioridad.ALTA,
      });
      expect(eventos.map((e) => [e.accion, e.detalle, e.actorId])).toEqual([
        ['estado', 'Pendiente → En proceso', colaborador.id],
        ['prioridad', 'media → alta', colaborador.id],
      ]);
      expect(r.estado).toBe(EstadoConsulta.EN_PROCESO);
    });

    it('al cambiar la fecha comprometida se rearma la alerta de vencimiento', async () => {
      const { servicio, repo } = crearCompleja([
        ticket({ alertaVencida: true }),
      ]);
      await servicio.update(5, { fechaCompromiso: '2026-12-31' }, responsable);
      expect(repo.update).toHaveBeenCalledWith(5, {
        fechaCompromiso: '2026-12-31',
        alertaVencida: false,
      });
    });

    it('sin cambios reales no escribe ni registra eventos', async () => {
      const { servicio, repo, eventos } = crearCompleja();
      await servicio.update(
        5,
        { estado: EstadoConsulta.PENDIENTE, prioridad: Prioridad.MEDIA },
        responsable,
      );
      expect(repo.update).not.toHaveBeenCalled();
      expect(eventos).toHaveLength(0);
    });

    it('el administrador reasigna: evento con el nombre y aviso al nuevo responsable', async () => {
      const { servicio, eventos, notificaciones } = crearCompleja();
      await servicio.update(5, { investigadorId: 5 }, admin);
      expect(eventos).toEqual([
        expect.objectContaining({ accion: 'asignada', detalle: 'Eva Choque' }),
      ]);
      expect(notificaciones.consultaAsignada).toHaveBeenCalledWith(
        'complejas',
        5,
        5,
        'Ticket JA-2026-0005 reasignado por un administrador.',
        'JA-2026-0005',
      );
    });

    it('reasignar a un investigador inexistente da 404', async () => {
      const { servicio } = crearCompleja();
      await expect(
        servicio.update(5, { investigadorId: 77 }, admin),
      ).rejects.toThrow('Investigador 77 no encontrado');
    });
  });

  describe('cancel', () => {
    it('el solicitante cancela un ticket abierto', async () => {
      const { servicio, repo, eventos } = crearCompleja();
      const r = await servicio.cancel(5, solicitante);
      expect(r.estado).toBe(EstadoConsulta.CANCELADA);
      expect(repo.update.mock.calls[0][1]).toMatchObject({
        estado: EstadoConsulta.CANCELADA,
        endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      });
      expect(eventos[0]).toMatchObject({ accion: 'cancelada', detalle: null });
    });

    it('el investigador responsable no puede cancelar', async () => {
      const { servicio } = crearCompleja();
      await expect(servicio.cancel(5, responsable)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('el administrador puede cancelar', async () => {
      const { servicio } = crearCompleja();
      await expect(servicio.cancel(5, admin)).resolves.toMatchObject({
        estado: EstadoConsulta.CANCELADA,
      });
    });

    it.each([EstadoConsulta.RESPONDIDA, EstadoConsulta.CANCELADA])(
      'no se cancela un ticket %s',
      async (estado) => {
        const { servicio } = crearCompleja([ticket({ estado })]);
        await expect(servicio.cancel(5, solicitante)).rejects.toBeInstanceOf(
          BadRequestException,
        );
      },
    );
  });

  describe('addRespuesta', () => {
    const dto = { costo: 150, detalle: 'Adjunto el cuadro.' };

    it('registra la respuesta, cierra el ticket y avisa al solicitante', async () => {
      const { servicio, repo, respuestaRepo, eventos, notificaciones } =
        crearCompleja();
      await servicio.addRespuesta(5, dto, responsable);
      expect([...respuestaRepo.filas.values()][0]).toMatchObject({
        ...dto,
        consultaComplejaId: 5,
      });
      expect(repo.filas.get(5)!.estado).toBe(EstadoConsulta.RESPONDIDA);
      expect(eventos[0]).toMatchObject({
        accion: 'respuesta',
        detalle: 'Costo: Bs. 150',
      });
      expect(notificaciones.consultaRespondida).toHaveBeenCalledWith(
        'complejas',
        5,
        solicitante.id,
        dto.detalle,
        'JA-2026-0005',
      );
    });

    it('no se responde un ticket cancelado', async () => {
      const { servicio } = crearCompleja([
        ticket({ estado: EstadoConsulta.CANCELADA }),
      ]);
      await expect(servicio.addRespuesta(5, dto, responsable)).rejects.toThrow(
        'La consulta fue cancelada',
      );
    });

    it('el solicitante no puede responder su propio ticket', async () => {
      const { servicio } = crearCompleja();
      await expect(
        servicio.addRespuesta(5, dto, solicitante),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('conversación', () => {
    it('mensaje del solicitante avisa a responsable y colaboradores', async () => {
      const { servicio, notificaciones, repos } = crearCompleja();
      const m = await servicio.addMensaje(
        5,
        { texto: '  ¿Novedades?  ' },
        solicitante,
      );
      expect(m).toMatchObject({
        texto: '¿Novedades?',
        autorId: solicitante.id,
      });
      expect(repos.get(MensajeConsulta).save).toHaveBeenCalled();
      expect(
        notificaciones.avisarInvestigador.mock.calls.map((c) => c[0]),
      ).toEqual([2, 3]);
      expect(notificaciones.avisarInvestigador.mock.calls[0][1]).toBe(
        'Nuevo mensaje en el ticket JA-2026-0005',
      );
      expect(notificaciones.avisarUsuario).not.toHaveBeenCalled();
    });

    it('mensaje del equipo avisa al solicitante', async () => {
      const { servicio, notificaciones } = crearCompleja();
      await servicio.addMensaje(5, { texto: 'Listo pronto' }, responsable);
      expect(notificaciones.avisarUsuario).toHaveBeenCalledWith(
        solicitante.id,
        'Nuevo mensaje en el ticket JA-2026-0005',
        'Listo pronto',
        'complejas',
        5,
      );
      expect(notificaciones.avisarInvestigador).not.toHaveBeenCalled();
    });
  });

  describe('colaboradores', () => {
    it('el responsable suma un colaborador: evento y aviso', async () => {
      const { servicio, eventos, notificaciones } = crearCompleja();
      const lista = await servicio.addColaborador(5, 5, responsable);
      expect(lista.map((c) => c.id)).toEqual([3, 5]);
      expect(eventos[0]).toMatchObject({
        accion: 'colaborador',
        detalle: 'Se sumó Eva Choque',
      });
      expect(notificaciones.consultaAsignada).toHaveBeenCalledWith(
        'complejas',
        5,
        5,
        'Fuiste sumado como colaborador del ticket JA-2026-0005.',
        'JA-2026-0005',
      );
    });

    it('un colaborador no puede cambiar el equipo', async () => {
      const { servicio } = crearCompleja();
      await expect(
        servicio.addColaborador(5, 5, colaborador),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('el responsable no puede sumarse como colaborador', async () => {
      const { servicio } = crearCompleja();
      await expect(servicio.addColaborador(5, 2, admin)).rejects.toThrow(
        'ya es el responsable',
      );
    });

    it('no se duplica un colaborador', async () => {
      const { servicio } = crearCompleja();
      await expect(servicio.addColaborador(5, 3, admin)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('retirar a quien no colabora da 404; retirar a un colaborador queda en el historial', async () => {
      const { servicio, eventos } = crearCompleja();
      await expect(
        servicio.removeColaborador(5, 5, admin),
      ).rejects.toBeInstanceOf(NotFoundException);
      await servicio.removeColaborador(5, 3, admin);
      expect(eventos[0]).toMatchObject({ detalle: 'Se retiró a Luis Mamani' });
    });
  });

  it('historial: los eventos sin actor se muestran como "Sistema"', async () => {
    const { servicio, eventos } = crearCompleja();
    eventos.push(
      { id: 0, accion: 'creada', actorId: 10, detalle: null },
      { id: 0, accion: 'vencida', actorId: null, detalle: 'x' },
    );
    const h = await servicio.findHistorial(5, solicitante);
    expect(h.map((e) => [e.accion, e.actor])).toEqual([
      ['creada', 'Nom Ape'],
      ['vencida', 'Sistema'],
    ]);
  });

  it('remove da 404 si el ticket no existe', async () => {
    const { servicio } = crearCompleja();
    await expect(servicio.remove(5)).resolves.toBeUndefined();
    await expect(servicio.remove(5)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ConsultaComplejaService.create', () => {
  const dto = { consulta: '  Empleo informal por sexo  ', categoriaId: 7 };

  it('sin investigador elegido asigna automáticamente por área y genera el código', async () => {
    const { servicio, asignacion, eventos, notificaciones, repo } =
      crearCompleja([]);
    const creada = await servicio.create(dto, solicitante);
    expect(asignacion.investigadorParaCategoria).toHaveBeenCalledWith(7);
    expect(creada).toMatchObject({
      consulta: 'Empleo informal por sexo',
      usuarioId: solicitante.id,
      investigadorId: 2,
      categoriaId: 7,
      codigo: `JA-${new Date().getFullYear()}-0042`,
    });
    expect(eventos.map((e) => [e.accion, e.detalle])).toEqual([
      ['creada', null],
      ['asignada', 'Asignación automática por área'],
    ]);
    expect(notificaciones.consultaAsignada).toHaveBeenCalledWith(
      'complejas',
      creada.id,
      2,
      expect.stringContaining('«Empleo informal por sexo»'),
      creada.codigo,
    );
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('respeta el investigador elegido por el solicitante', async () => {
    const { servicio, asignacion, eventos } = crearCompleja([]);
    const creada = await servicio.create(
      { ...dto, investigadorId: 3 },
      solicitante,
    );
    expect(asignacion.investigadorParaCategoria).not.toHaveBeenCalled();
    expect(creada.investigadorId).toBe(3);
    expect(eventos[1].detalle).toBe('Elegido por el solicitante');
  });

  it('sin investigadores en el área queda sin asignar y sin evento de asignación', async () => {
    const { servicio, eventos } = crearCompleja([], { asignado: null });
    const creada = await servicio.create(dto, solicitante);
    expect(creada.investigadorId).toBeNull();
    expect(eventos.map((e) => e.accion)).toEqual(['creada']);
  });

  it('categoría inexistente: 404', async () => {
    const { servicio } = crearCompleja([], { categoriaExiste: false });
    await expect(servicio.create(dto, solicitante)).rejects.toThrow(
      'Categoría 7 no encontrada',
    );
  });

  it('investigador elegido inexistente: 404', async () => {
    const { servicio } = crearCompleja([], { investigadorExiste: false });
    await expect(
      servicio.create({ ...dto, investigadorId: 99 }, solicitante),
    ).rejects.toThrow('Investigador 99 no encontrado');
  });
});

describe('ConsultaFiltroService.create', () => {
  function crear(filtro: Partial<Filtro> | null) {
    const entorno = crearEntorno();
    const repo = repoEnMemoria();
    const asignacion = {
      investigadorParaCategoria: jest.fn().mockResolvedValue(2),
    };
    const servicio = new ConsultaFiltroService(
      repo as unknown as Repository<ConsultaFiltro>,
      repoEnMemoria() as unknown as Repository<any>,
      {
        findOne: jest.fn().mockResolvedValue(filtro),
      } as unknown as Repository<Filtro>,
      {
        exists: jest.fn().mockResolvedValue(true),
      } as unknown as Repository<Investigador>,
      asignacion as unknown as AsignacionService,
      entorno.notificaciones as unknown as NotificacionesService,
      entorno.dataSource as unknown as DataSource,
    );
    // findOneFor devuelve las relaciones que usa el resumen de la notificación.
    repo.findOne.mockImplementation(({ where }: { where: { id: number } }) =>
      Promise.resolve({
        ...repo.filas.get(where.id)!,
        usuario: { nombres: 'Sol', apellidos: 'I' },
        filtro: {
          indicador: { indicador: 'Pobreza' },
          desegregacion: { desagregacion: 'Rural' },
          year: { year: 2022 },
          fuente: { fuente: 'INE' },
        },
      }),
    );
    return { servicio, asignacion, ...entorno };
  }

  it('asigna según la categoría del filtro y resume el dato pedido', async () => {
    const { servicio, asignacion, notificaciones } = crear({
      id: 8,
      categoriaId: 4,
    });
    const creada = await servicio.create({ filtroId: 8 }, solicitante);
    expect(asignacion.investigadorParaCategoria).toHaveBeenCalledWith(4);
    expect(creada).toMatchObject({ filtroId: 8, investigadorId: 2 });
    expect(notificaciones.consultaAsignada.mock.calls[0][3]).toBe(
      'Pobreza — Rural, 2022 (INE). Solicitante: Sol I.',
    );
  });

  it('filtro inexistente: 404', async () => {
    const { servicio } = crear(null);
    await expect(servicio.create({ filtroId: 8 }, solicitante)).rejects.toThrow(
      'Filtro 8 no encontrado',
    );
  });
});

describe('ConsultaRapidaService', () => {
  const filtroBase = {
    id: 8,
    indicador: { indicador: 'Pobreza', unidad: '%' },
    desegregacion: {
      desagregacion: 'Rural',
      tipoDesegregacion: { tipoDesg: 'Área' },
    },
    year: { year: 2022 },
    fuente: {
      fuente: 'INE',
      nombreCompleto: 'Instituto Nacional de Estadística',
    },
  };

  function crear(filtro: object | null, inicial: Registro[] = []) {
    const entorno = crearEntorno();
    const repo = repoEnMemoria(inicial);
    const respuestaRepo = repoEnMemoria();
    const servicio = new ConsultaRapidaService(
      repo as unknown as Repository<ConsultaRapida>,
      respuestaRepo as unknown as Repository<any>,
      {
        findOne: jest.fn().mockResolvedValue(filtro),
      } as unknown as Repository<Filtro>,
      entorno.notificaciones as unknown as NotificacionesService,
      entorno.dataSource as unknown as DataSource,
    );
    return { servicio, repo, respuestaRepo, ...entorno };
  }

  it('si el filtro tiene valor responde al instante y sin costo', async () => {
    const { servicio, respuestaRepo, eventos } = crear({
      ...filtroBase,
      valor: 52.3,
    });
    const creada = await servicio.create({ filtroId: 8 }, solicitante);
    expect(creada.estado).toBe(EstadoConsulta.RESPONDIDA);
    expect(creada.endDate).toBe(creada.startDate);
    const [respuesta] = [...respuestaRepo.filas.values()];
    expect(respuesta).toMatchObject({ consultaRapidaId: creada.id, costo: 0 });
    expect(respuesta.detalle).toBe(
      `Pobreza — Área: Rural, 2022: ${(52.3).toLocaleString('es-BO')} %. Fuente: Instituto Nacional de Estadística.`,
    );
    expect(eventos.map((e) => e.accion)).toEqual(['creada', 'respuesta']);
  });

  it('si el filtro no tiene valor queda pendiente y sin respuesta', async () => {
    const { servicio, respuestaRepo } = crear({ ...filtroBase, valor: null });
    const creada = await servicio.create({ filtroId: 8 }, solicitante);
    expect(creada.estado).toBe(EstadoConsulta.PENDIENTE);
    expect(creada.endDate).toBeNull();
    expect(respuestaRepo.filas.size).toBe(0);
  });

  it('filtro inexistente: 404', async () => {
    const { servicio } = crear(null);
    await expect(
      servicio.create({ filtroId: 8 }, solicitante),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('no admite investigador, prioridad ni plazo, ni colaboradores', async () => {
    const { servicio } = crear(null, [ticket({ investigadorId: undefined })]);
    await expect(
      servicio.update(5, { prioridad: Prioridad.ALTA }, admin),
    ).rejects.toThrow('Las consultas rápidas no tienen investigador');
    await expect(servicio.addColaborador(5, 3, admin)).rejects.toThrow(
      'Las consultas rápidas no tienen equipo',
    );
  });

  it('un investigador solo ve sus propias consultas rápidas', async () => {
    const { servicio, repo } = crear(null);
    await servicio.findAllFor(responsable);
    expect((repo.find.mock.calls[0] as any)[0].where).toEqual([
      { usuarioId: responsable.id },
    ]);
  });
});
