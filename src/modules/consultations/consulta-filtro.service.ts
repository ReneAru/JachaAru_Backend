import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ConsultaFiltro } from '../../entities/consulta-filtro.entity';
import { RespuestaConsultaFiltro } from '../../entities/respuesta-consulta-filtro.entity';
import { Filtro } from '../../entities/filtro.entity';
import { Investigador } from '../../entities/investigador.entity';
import { CreateConsultaFiltroDto } from '../../dto/consulta.dto';
import { AuthUser } from '../../common/auth.decorators';
import { ConsultaBaseService } from './consulta-base.service';
import { AsignacionService } from './asignacion.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { FILTRO_RELATIONS } from './consulta-rapida.service';

/** Consulta con filtro: un investigador del área procesa el dato y responde. */
@Injectable()
export class ConsultaFiltroService extends ConsultaBaseService<
  ConsultaFiltro,
  RespuestaConsultaFiltro
> {
  protected readonly label = 'Consulta con filtro';
  protected readonly tipo = 'filtros' as const;
  protected readonly relations = [
    ...FILTRO_RELATIONS,
    'usuario',
    'investigador',
  ];
  protected readonly respuestaFk = 'consultaFiltroId';
  protected readonly conInvestigador = true;

  constructor(
    @InjectRepository(ConsultaFiltro) repo: Repository<ConsultaFiltro>,
    @InjectRepository(RespuestaConsultaFiltro)
    respuestaRepo: Repository<RespuestaConsultaFiltro>,
    @InjectRepository(Filtro) private filtroRepo: Repository<Filtro>,
    @InjectRepository(Investigador)
    private investigadorRepo: Repository<Investigador>,
    private asignacion: AsignacionService,
    notificaciones: NotificacionesService,
    dataSource: DataSource,
  ) {
    super(repo, respuestaRepo, notificaciones, dataSource);
  }

  async create(
    dto: CreateConsultaFiltroDto,
    user: AuthUser,
  ): Promise<ConsultaFiltro> {
    const filtro = await this.filtroRepo.findOne({
      where: { id: dto.filtroId },
      select: ['id', 'categoriaId'],
    });
    if (!filtro) {
      throw new NotFoundException(`Filtro ${dto.filtroId} no encontrado`);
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
      (await this.asignacion.investigadorParaCategoria(filtro.categoriaId));

    const consulta = await this.repo.save(
      this.repo.create({
        usuarioId: user.id,
        filtroId: filtro.id,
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

  private resumen(c: ConsultaFiltro): string {
    const f = c.filtro;
    return `${f.indicador.indicador} — ${f.desegregacion.desagregacion}, ${f.year.year} (${f.fuente.fuente}). Solicitante: ${c.usuario.nombres} ${c.usuario.apellidos}.`;
  }
}
