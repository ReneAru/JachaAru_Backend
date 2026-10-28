import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ConsultaCompleja } from '../../entities/consulta-compleja.entity';
import { RespuestaConsultaCompleja } from '../../entities/respuesta-consulta-compleja.entity';
import { Categoria } from '../../entities/categoria.entity';
import { Investigador } from '../../entities/investigador.entity';
import { CreateConsultaComplejaDto } from '../../dto/consulta.dto';
import { AuthUser } from '../../common/auth.decorators';
import { ConsultaBaseService } from './consulta-base.service';
import { AsignacionService } from './asignacion.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

/** Consulta compleja: pedido en texto libre que requiere procesamiento a medida. */
@Injectable()
export class ConsultaComplejaService extends ConsultaBaseService<
  ConsultaCompleja,
  RespuestaConsultaCompleja
> {
  protected readonly label = 'Consulta compleja';
  protected readonly tipo = 'complejas' as const;
  protected readonly relations = ['usuario', 'investigador'];
  protected readonly respuestaFk = 'consultaComplejaId';
  protected readonly conInvestigador = true;

  constructor(
    @InjectRepository(ConsultaCompleja) repo: Repository<ConsultaCompleja>,
    @InjectRepository(RespuestaConsultaCompleja)
    respuestaRepo: Repository<RespuestaConsultaCompleja>,
    @InjectRepository(Categoria) private categoriaRepo: Repository<Categoria>,
    @InjectRepository(Investigador)
    private investigadorRepo: Repository<Investigador>,
    private asignacion: AsignacionService,
    notificaciones: NotificacionesService,
    dataSource: DataSource,
  ) {
    super(repo, respuestaRepo, notificaciones, dataSource);
  }

  async create(
    dto: CreateConsultaComplejaDto,
    user: AuthUser,
  ): Promise<ConsultaCompleja> {
    if (
      dto.categoriaId &&
      !(await this.categoriaRepo.exists({ where: { id: dto.categoriaId } }))
    ) {
      throw new NotFoundException(`Categoría ${dto.categoriaId} no encontrada`);
    }
    if (
      dto.investigadorId &&
      !(await this.investigadorRepo.exists({
        where: { id: dto.investigadorId },
      }))
    ) {
      throw new NotFoundException(
        `Investigador ${dto.investigadorId} no encontrado`,
      );
    }
    const investigadorId =
      dto.investigadorId ??
      (await this.asignacion.investigadorParaCategoria(dto.categoriaId));

    const consulta = await this.repo.save(
      this.repo.create({
        consulta: dto.consulta.trim(),
        categoriaId: dto.categoriaId ?? null,
        usuarioId: user.id,
        investigadorId,
        prioridad: dto.prioridad,
        startDate: new Date().toISOString().slice(0, 10) as unknown as Date,
        endDate: (dto.endDate ?? null) as unknown as Date,
      }),
    );
    await this.alCrear(consulta.id, user, null);
    if (investigadorId) {
      await this.registrar(
        consulta.id,
        null,
        'asignada',
        dto.investigadorId
          ? 'Elegido por el solicitante'
          : 'Asignación automática por área',
      );
    }
    const creada = await this.findOneFor(consulta.id, user);
    this.notificaciones.consultaAsignada(
      this.tipo,
      creada.id,
      investigadorId,
      this.resumen(creada),
      creada.codigo,
    );
    return creada;
  }

  private resumen(c: ConsultaCompleja): string {
    return `«${c.consulta}». Solicitante: ${c.usuario.nombres} ${c.usuario.apellidos}.`;
  }
}
