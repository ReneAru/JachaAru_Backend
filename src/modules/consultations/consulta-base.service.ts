import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { FindOptionsWhere, In, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import { EstadoConsulta } from '../../entities/consulta-estado';
import { UpdateConsultaDto, CreateRespuestaDto } from '../../dto/consulta.dto';
import {
  NotificacionesService,
  TipoConsulta,
} from '../notificaciones/notificaciones.service';

/** Campos comunes a los tres tipos de consulta. */
export interface ConsultaLike {
  id: number;
  usuarioId: number;
  investigadorId?: number | null;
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

/**
 * Lógica compartida por las consultas rápidas, con filtro y complejas:
 * control de acceso, listados según el rol, cambios de estado y respuestas.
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
  ) {}

  findAllFor(user: AuthUser, estado?: EstadoConsulta): Promise<C[]> {
    const where: Record<string, unknown> = {};
    if (estado) where.estado = estado;
    if (user.rol === Rol.INVESTIGADOR && this.conInvestigador) {
      where.investigadorId = user.investigadorId ?? -1;
    } else if (user.rol !== Rol.ADMIN) {
      where.usuarioId = user.id;
    }
    return this.repo.find({
      where: where as FindOptionsWhere<C>,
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
    this.assertCanView(consulta, user);
    return consulta;
  }

  /** Investigador asignado o administrador: cambia estado, fecha o asignación. */
  async update(id: number, dto: UpdateConsultaDto, user: AuthUser): Promise<C> {
    const consulta = await this.findOneFor(id, user);
    this.assertCanManage(consulta, user);
    if (dto.investigadorId !== undefined && user.rol !== Rol.ADMIN) {
      throw new ForbiddenException(
        'Solo un administrador puede reasignar consultas',
      );
    }
    if (dto.investigadorId !== undefined && !this.conInvestigador) {
      throw new BadRequestException(
        'Este tipo de consulta no tiene investigador',
      );
    }
    const changes: Record<string, unknown> = {};
    if (dto.estado) changes.estado = dto.estado;
    if (dto.endDate) changes.endDate = dto.endDate;
    if (dto.investigadorId !== undefined)
      changes.investigadorId = dto.investigadorId;
    await this.repo.update(id, changes as never);
    const actualizada = await this.findOneFor(id, user);
    if (
      dto.investigadorId !== undefined &&
      dto.investigadorId !== consulta.investigadorId
    ) {
      this.notificaciones.consultaAsignada(
        this.tipo,
        id,
        dto.investigadorId,
        `Consulta #${id} reasignada por un administrador.`,
      );
    }
    return actualizada;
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
    return this.findOneFor(id, user);
  }

  async remove(id: number): Promise<void> {
    const result = await this.repo.softDelete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`${this.label} ${id} no encontrada`);
    }
  }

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
    this.assertCanManage(consulta, user);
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
    this.notificaciones.consultaRespondida(
      this.tipo,
      id,
      consulta.usuarioId,
      dto.detalle,
    );
    return respuesta as unknown as R;
  }

  async countByEstado(user: AuthUser): Promise<Record<EstadoConsulta, number>> {
    const items = await this.findAllFor(user);
    const counts = Object.fromEntries(
      Object.values(EstadoConsulta).map((e) => [e, 0]),
    ) as Record<EstadoConsulta, number>;
    for (const c of items) counts[c.estado]++;
    return counts;
  }

  protected assertCanView(c: C, user: AuthUser): void {
    if (user.rol === Rol.ADMIN || c.usuarioId === user.id) return;
    if (
      this.conInvestigador &&
      user.rol === Rol.INVESTIGADOR &&
      c.investigadorId === user.investigadorId
    )
      return;
    throw new ForbiddenException('No tiene acceso a esta consulta');
  }

  protected assertCanManage(c: C, user: AuthUser): void {
    if (user.rol === Rol.ADMIN) return;
    if (
      this.conInvestigador &&
      user.rol === Rol.INVESTIGADOR &&
      c.investigadorId === user.investigadorId
    )
      return;
    throw new ForbiddenException(
      'Solo el investigador asignado o un administrador puede gestionar la consulta',
    );
  }

  protected static abiertas() {
    return In(ABIERTAS);
  }
}
