import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { DataSource, FindOptionsWhere, In, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import { EstadoConsulta } from '../../entities/consulta-estado';
import { Prioridad } from '../../entities/ticket';
import { MensajeConsulta } from '../../entities/mensaje-consulta.entity';
import { ColaboradorConsulta } from '../../entities/colaborador-consulta.entity';
import { EventoConsulta } from '../../entities/evento-consulta.entity';
import { Investigador } from '../../entities/investigador.entity';
import {
  UpdateConsultaDto,
  CreateRespuestaDto,
  CreateMensajeDto,
} from '../../dto/consulta.dto';
import {
  NotificacionesService,
  TipoConsulta,
} from '../notificaciones/notificaciones.service';

/** Campos comunes a los tres tipos de consulta. */
export interface ConsultaLike {
  id: number;
  codigo: string | null;
  usuarioId: number;
  investigadorId?: number | null;
  prioridad?: Prioridad;
  fechaCompromiso?: string | null;
  estado: EstadoConsulta;
  startDate: Date | string;
  endDate: Date | string | null;
}

/** Campos comunes a las tres tablas de respuesta. */
export interface RespuestaLike {
  id: number;
  costo: number;
  documento: string;
  detalle: string;
}

export const ABIERTAS = [EstadoConsulta.PENDIENTE, EstadoConsulta.EN_PROCESO];

const today = () => new Date().toISOString().slice(0, 10);

const ETIQUETA_ESTADO: Record<EstadoConsulta, string> = {
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  respondida: 'Respondida',
  cancelada: 'Cancelada',
};

/**
 * Lógica compartida por las consultas rápidas, con filtro y complejas:
 * control de acceso, listados según el rol, estados, respuestas y el manejo
 * de tickets (código, prioridad, plazo, conversación, colaboradores e historial).
 */
export abstract class ConsultaBaseService<
  C extends ConsultaLike,
  R extends RespuestaLike,
> {
  protected abstract readonly label: string;
  protected abstract readonly tipo: TipoConsulta;
  protected abstract readonly relations: string[];
  /** Nombre de la columna que vincula la respuesta con su consulta. */
  protected abstract readonly respuestaFk: string;
  /** Indica si este tipo de consulta tiene investigador asignado. */
  protected abstract readonly conInvestigador: boolean;

  constructor(
    protected readonly repo: Repository<C>,
    protected readonly respuestaRepo: Repository<R>,
    protected readonly notificaciones: NotificacionesService,
    protected readonly dataSource: DataSource,
  ) {}

  // ------------------------------------------------------------ consultas

  /**
   * Usuario: sus consultas. Investigador: las propias, las asignadas y en las
   * que colabora. Administrador: todas.
   */
  async findAllFor(user: AuthUser, estado?: EstadoConsulta): Promise<C[]> {
    const base: Record<string, unknown> = estado ? { estado } : {};
    let where: Record<string, unknown>[];
    if (user.rol === Rol.ADMIN) {
      where = [base];
    } else if (user.rol === Rol.INVESTIGADOR && this.conInvestigador) {
      const inv = user.investigadorId ?? -1;
      const colaboraciones = await this.colaboracionesDe(inv);
      where = [
        { ...base, usuarioId: user.id },
        { ...base, investigadorId: inv },
        ...(colaboraciones.length ? [{ ...base, id: In(colaboraciones) }] : []),
      ];
    } else {
      where = [{ ...base, usuarioId: user.id }];
    }
    return this.repo.find({
      where: where as FindOptionsWhere<C>[],
      relations: this.relations,
      order: { id: 'DESC' } as never,
    });
  }

  async findOneFor(id: number, user: AuthUser): Promise<C> {
    const consulta = await this.repo.findOne({
      where: { id } as FindOptionsWhere<C>,
      relations: [...this.relations, 'respuestas'],
    });
    if (!consulta) {
      throw new NotFoundException(`${this.label} ${id} no encontrada`);
    }
    await this.assertCanView(consulta, user);
    return consulta;
  }

  /**
   * Investigador del ticket o administrador: estado, prioridad, fecha
   * comprometida y, solo el administrador, el investigador responsable.
   */
  async update(id: number, dto: UpdateConsultaDto, user: AuthUser): Promise<C> {
    const consulta = await this.findOneFor(id, user);
    await this.assertCanManage(consulta, user);
    if (dto.investigadorId !== undefined && user.rol !== Rol.ADMIN) {
      throw new ForbiddenException(
        'Solo un administrador puede reasignar consultas',
      );
    }
    if (
      !this.conInvestigador &&
      (dto.investigadorId !== undefined ||
        dto.prioridad !== undefined ||
        dto.fechaCompromiso !== undefined)
    ) {
      throw new BadRequestException(
        'Las consultas rápidas no tienen investigador, prioridad ni plazo',
      );
    }

    const changes: Record<string, unknown> = {};
    const eventos: [string, string][] = [];
    if (dto.estado && dto.estado !== consulta.estado) {
      changes.estado = dto.estado;
      eventos.push([
        'estado',
        `${ETIQUETA_ESTADO[consulta.estado]} → ${ETIQUETA_ESTADO[dto.estado]}`,
      ]);
    }
    if (dto.endDate) changes.endDate = dto.endDate;
    if (dto.prioridad && dto.prioridad !== consulta.prioridad) {
      changes.prioridad = dto.prioridad;
      eventos.push(['prioridad', `${consulta.prioridad} → ${dto.prioridad}`]);
    }
    if (
      dto.fechaCompromiso !== undefined &&
      dto.fechaCompromiso !== consulta.fechaCompromiso
    ) {
      changes.fechaCompromiso = dto.fechaCompromiso;
      changes.alertaVencida = false;
      eventos.push(['plazo', `Fecha comprometida: ${dto.fechaCompromiso}`]);
    }
    const reasignada =
      dto.investigadorId !== undefined &&
      dto.investigadorId !== consulta.investigadorId;
    if (reasignada) {
      changes.investigadorId = dto.investigadorId;
      eventos.push([
        'asignada',
        await this.nombreInvestigador(dto.investigadorId!),
      ]);
    }
    if (Object.keys(changes).length) {
      await this.repo.update(id, changes as never);
    }
    for (const [accion, detalle] of eventos) {
      await this.registrar(id, user.id, accion, detalle);
    }
    if (reasignada) {
      this.notificaciones.consultaAsignada(
        this.tipo,
        id,
        dto.investigadorId,
        `Ticket ${this.etiqueta(consulta)} reasignado por un administrador.`,
        consulta.codigo,
      );
    }
    return this.findOneFor(id, user);
  }

  /** El solicitante puede cancelar mientras la consulta siga abierta. */
  async cancel(id: number, user: AuthUser): Promise<C> {
    const consulta = await this.findOneFor(id, user);
    if (consulta.usuarioId !== user.id && user.rol !== Rol.ADMIN) {
      throw new ForbiddenException(
        'Solo el solicitante puede cancelar la consulta',
      );
    }
    if (!ABIERTAS.includes(consulta.estado)) {
      throw new BadRequestException(
        `No se puede cancelar una consulta ${consulta.estado}`,
      );
    }
    await this.repo.update(id, {
      estado: EstadoConsulta.CANCELADA,
      endDate: today(),
    } as never);
    await this.registrar(id, user.id, 'cancelada', null);
    return this.findOneFor(id, user);
  }

  async remove(id: number): Promise<void> {
    const result = await this.repo.softDelete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`${this.label} ${id} no encontrada`);
    }
  }

  // ------------------------------------------------------------ respuestas

  async findRespuestas(id: number, user: AuthUser): Promise<R[]> {
    await this.findOneFor(id, user);
    return this.respuestaRepo.find({
      where: { [this.respuestaFk]: id } as FindOptionsWhere<R>,
      order: { id: 'ASC' } as never,
    });
  }

  /** Registra la respuesta y marca la consulta como respondida. */
  async addRespuesta(
    id: number,
    dto: CreateRespuestaDto,
    user: AuthUser,
  ): Promise<R> {
    const consulta = await this.findOneFor(id, user);
    await this.assertCanManage(consulta, user);
    if (consulta.estado === EstadoConsulta.CANCELADA) {
      throw new BadRequestException('La consulta fue cancelada');
    }
    const respuesta = await this.respuestaRepo.save(
      this.respuestaRepo.create({ ...dto, [this.respuestaFk]: id } as never),
    );
    await this.repo.update(id, {
      estado: EstadoConsulta.RESPONDIDA,
      endDate: today(),
    } as never);
    await this.registrar(id, user.id, 'respuesta', `Costo: Bs. ${dto.costo}`);
    this.notificaciones.consultaRespondida(
      this.tipo,
      id,
      consulta.usuarioId,
      dto.detalle,
      consulta.codigo,
    );
    return respuesta as unknown as R;
  }

  // ------------------------------------------------------------ conversación

  async findMensajes(id: number, user: AuthUser): Promise<MensajeConsulta[]> {
    await this.findOneFor(id, user);
    return this.dataSource.getRepository(MensajeConsulta).find({
      where: { tipo: this.tipo, consultaId: id },
      relations: ['autor'],
      order: { id: 'ASC' },
    });
  }

  /** Mensaje en el ticket; avisa a la otra parte por correo y Telegram. */
  async addMensaje(
    id: number,
    dto: CreateMensajeDto,
    user: AuthUser,
  ): Promise<MensajeConsulta> {
    const consulta = await this.findOneFor(id, user);
    const repo = this.dataSource.getRepository(MensajeConsulta);
    const guardado = await repo.save(
      repo.create({
        tipo: this.tipo,
        consultaId: id,
        autorId: user.id,
        texto: dto.texto.trim(),
      }),
    );
    const asunto = `Nuevo mensaje en el ticket ${this.etiqueta(consulta)}`;
    if (consulta.usuarioId === user.id) {
      for (const inv of await this.equipo(consulta)) {
        this.notificaciones.avisarInvestigador(
          inv,
          asunto,
          dto.texto,
          this.tipo,
          id,
        );
      }
    } else {
      this.notificaciones.avisarUsuario(
        consulta.usuarioId,
        asunto,
        dto.texto,
        this.tipo,
        id,
      );
    }
    return repo.findOneOrFail({
      where: { id: guardado.id },
      relations: ['autor'],
    });
  }

  // ------------------------------------------------------------ colaboradores

  async findColaboradores(id: number, user: AuthUser) {
    await this.findOneFor(id, user);
    const filas = await this.dataSource
      .getRepository(ColaboradorConsulta)
      .find({
        where: { tipo: this.tipo, consultaId: id },
        relations: ['investigador'],
        order: { id: 'ASC' },
      });
    return filas.map((f) => ({
      id: f.investigadorId,
      nombre: f.investigador.nombre,
      apellido: f.investigador.apellido,
      especialidad: f.investigador.especialidad,
    }));
  }

  /** Administrador o investigador responsable suman colaboradores al ticket. */
  async addColaborador(id: number, investigadorId: number, user: AuthUser) {
    const consulta = await this.findOneFor(id, user);
    this.assertResponsable(consulta, user);
    if (investigadorId === consulta.investigadorId) {
      throw new BadRequestException('El investigador ya es el responsable');
    }
    const nombre = await this.nombreInvestigador(investigadorId);
    const repo = this.dataSource.getRepository(ColaboradorConsulta);
    if (
      await repo.exists({
        where: { tipo: this.tipo, consultaId: id, investigadorId },
      })
    ) {
      throw new ConflictException('El investigador ya colabora en el ticket');
    }
    await repo.insert({ tipo: this.tipo, consultaId: id, investigadorId });
    await this.registrar(id, user.id, 'colaborador', `Se sumó ${nombre}`);
    this.notificaciones.consultaAsignada(
      this.tipo,
      id,
      investigadorId,
      `Fuiste sumado como colaborador del ticket ${this.etiqueta(consulta)}.`,
      consulta.codigo,
    );
    return this.findColaboradores(id, user);
  }

  async removeColaborador(id: number, investigadorId: number, user: AuthUser) {
    const consulta = await this.findOneFor(id, user);
    this.assertResponsable(consulta, user);
    const result = await this.dataSource
      .getRepository(ColaboradorConsulta)
      .delete({ tipo: this.tipo, consultaId: id, investigadorId });
    if (!result.affected)
      throw new NotFoundException('El investigador no colabora en el ticket');
    await this.registrar(
      id,
      user.id,
      'colaborador',
      `Se retiró a ${await this.nombreInvestigador(investigadorId)}`,
    );
  }

  // ------------------------------------------------------------ historial

  async findHistorial(id: number, user: AuthUser) {
    await this.findOneFor(id, user);
    const eventos = await this.dataSource.getRepository(EventoConsulta).find({
      where: { tipo: this.tipo, consultaId: id },
      relations: ['actor'],
      order: { id: 'ASC' },
    });
    return eventos.map((e) => ({
      id: e.id,
      fecha: e.createdAt,
      accion: e.accion,
      detalle: e.detalle,
      actor: e.actor ? `${e.actor.nombres} ${e.actor.apellidos}` : 'Sistema',
    }));
  }

  // ------------------------------------------------------------ resumen

  async countByEstado(
    user: AuthUser,
  ): Promise<Record<EstadoConsulta | 'vencidas', number>> {
    const items = await this.findAllFor(user);
    const counts = Object.fromEntries(
      [...Object.values(EstadoConsulta), 'vencidas'].map((e) => [e, 0]),
    ) as Record<EstadoConsulta | 'vencidas', number>;
    for (const c of items) {
      counts[c.estado]++;
      if ((c as unknown as { vencida?: boolean }).vencida) counts.vencidas++;
    }
    return counts;
  }

  // ------------------------------------------------------------ auxiliares

  /** Asigna el siguiente código de ticket (JA-AAAA-NNNN) y registra la creación. */
  protected async alCrear(
    id: number,
    user: AuthUser,
    detalle: string | null,
  ): Promise<void> {
    const [{ n }] = await this.dataSource.query<{ n: string }[]>(
      `SELECT nextval('ticket_seq') AS n`,
    );
    const codigo = `JA-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`;
    await this.repo.update(id, { codigo } as never);
    await this.registrar(id, user.id, 'creada', detalle);
  }

  protected async registrar(
    consultaId: number,
    actorId: number | null,
    accion: string,
    detalle: string | null,
  ): Promise<void> {
    const repo = this.dataSource.getRepository(EventoConsulta);
    await repo.insert({
      tipo: this.tipo,
      consultaId,
      actorId,
      accion,
      detalle,
    });
  }

  protected etiqueta(c: ConsultaLike): string {
    return c.codigo ?? `#${c.id}`;
  }

  /** Responsable y colaboradores del ticket. */
  protected async equipo(c: ConsultaLike): Promise<number[]> {
    if (!this.conInvestigador) return [];
    const colaboradores = await this.dataSource
      .getRepository(ColaboradorConsulta)
      .find({
        where: { tipo: this.tipo, consultaId: c.id },
        select: ['investigadorId'],
      });
    return [
      ...(c.investigadorId ? [c.investigadorId] : []),
      ...colaboradores.map((x) => x.investigadorId),
    ];
  }

  private async colaboracionesDe(investigadorId: number): Promise<number[]> {
    const filas = await this.dataSource
      .getRepository(ColaboradorConsulta)
      .find({
        where: { tipo: this.tipo, investigadorId },
        select: ['consultaId'],
      });
    return filas.map((f) => f.consultaId);
  }

  private async nombreInvestigador(id: number): Promise<string> {
    const inv = await this.dataSource
      .getRepository(Investigador)
      .findOne({ where: { id }, select: ['id', 'nombre', 'apellido'] });
    if (!inv) throw new NotFoundException(`Investigador ${id} no encontrado`);
    return `${inv.nombre} ${inv.apellido}`;
  }

  protected async assertCanView(c: C, user: AuthUser): Promise<void> {
    if (user.rol === Rol.ADMIN || c.usuarioId === user.id) return;
    if (
      user.rol === Rol.INVESTIGADOR &&
      user.investigadorId &&
      (await this.equipo(c)).includes(user.investigadorId)
    )
      return;
    throw new ForbiddenException('No tiene acceso a esta consulta');
  }

  /** Administrador, investigador responsable o colaborador. */
  protected async assertCanManage(c: C, user: AuthUser): Promise<void> {
    if (user.rol === Rol.ADMIN) return;
    if (
      user.rol === Rol.INVESTIGADOR &&
      user.investigadorId &&
      (await this.equipo(c)).includes(user.investigadorId)
    )
      return;
    throw new ForbiddenException(
      'Solo el equipo asignado o un administrador puede gestionar la consulta',
    );
  }

  /** Administrador o investigador responsable. */
  private assertResponsable(c: C, user: AuthUser): void {
    if (!this.conInvestigador) {
      throw new BadRequestException('Las consultas rápidas no tienen equipo');
    }
    if (user.rol === Rol.ADMIN) return;
    if (
      user.rol === Rol.INVESTIGADOR &&
      c.investigadorId === user.investigadorId
    )
      return;
    throw new ForbiddenException(
      'Solo el investigador responsable o un administrador puede cambiar el equipo',
    );
  }
}
