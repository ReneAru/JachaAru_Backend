import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ConsultaRapida } from '../../entities/consulta-rapida.entity';
import { RespuestaConsultaRapida } from '../../entities/respuesta-consulta-rapida.entity';
import { Filtro } from '../../entities/filtro.entity';
import { EstadoConsulta } from '../../entities/consulta-estado';
import { CreateConsultaRapidaDto } from '../../dto/consulta.dto';
import { AuthUser } from '../../common/auth.decorators';
import { ConsultaBaseService } from './consulta-base.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

export const FILTRO_RELATIONS = [
  'filtro',
  'filtro.categoria',
  'filtro.tema',
  'filtro.indicador',
  'filtro.desegregacion',
  'filtro.desegregacion.tipoDesegregacion',
  'filtro.year',
  'filtro.fuente',
  'filtro.fichaMetodologica',
];

/** Describe en texto el dato de un filtro: indicador, desagregación, año, valor y fuente. */
export function describirDato(f: Filtro): string {
  const unidad = f.indicador.unidad ? ` ${f.indicador.unidad}` : '';
  const valor =
    f.valor === null
      ? 'sin dato'
      : `${f.valor.toLocaleString('es-BO')}${unidad}`;
  return (
    `${f.indicador.indicador} — ${f.desegregacion.tipoDesegregacion?.tipoDesg ?? ''}: ${f.desegregacion.desagregacion}, ` +
    `${f.year.year}: ${valor}. Fuente: ${f.fuente.nombreCompleto ?? f.fuente.fuente}.`
  );
}

/**
 * Consulta rápida: el dato ya existe en el catálogo, así que se responde
 * al instante y sin costo. Si el filtro aún no tiene valor queda pendiente.
 */
@Injectable()
export class ConsultaRapidaService extends ConsultaBaseService<
  ConsultaRapida,
  RespuestaConsultaRapida
> {
  protected readonly label = 'Consulta rápida';
  protected readonly tipo = 'rapidas' as const;
  protected readonly relations = [...FILTRO_RELATIONS, 'usuario'];
  protected readonly respuestaFk = 'consultaRapidaId';
  protected readonly conInvestigador = false;

  constructor(
    @InjectRepository(ConsultaRapida) repo: Repository<ConsultaRapida>,
    @InjectRepository(RespuestaConsultaRapida)
    respuestaRepo: Repository<RespuestaConsultaRapida>,
    @InjectRepository(Filtro) private filtroRepo: Repository<Filtro>,
    notificaciones: NotificacionesService,
    dataSource: DataSource,
  ) {
    super(repo, respuestaRepo, notificaciones, dataSource);
  }

  async create(
    dto: CreateConsultaRapidaDto,
    user: AuthUser,
  ): Promise<ConsultaRapida> {
    const filtro = await this.filtroRepo.findOne({
      where: { id: dto.filtroId },
      relations: [
        'indicador',
        'desegregacion',
        'desegregacion.tipoDesegregacion',
        'year',
        'fuente',
      ],
    });
    if (!filtro) {
      throw new NotFoundException(`Filtro ${dto.filtroId} no encontrado`);
    }

    const hoy = new Date().toISOString().slice(0, 10);
    const conDato = filtro.valor !== null;
    const consulta = await this.repo.save(
      this.repo.create({
        usuarioId: user.id,
        filtroId: filtro.id,
        startDate: hoy as unknown as Date,
        endDate: (conDato ? hoy : null) as unknown as Date,
        estado: conDato ? EstadoConsulta.RESPONDIDA : EstadoConsulta.PENDIENTE,
      }),
    );
    await this.alCrear(consulta.id, user, null);
    if (conDato) {
      await this.registrar(
        consulta.id,
        null,
        'respuesta',
        'Respuesta automática con el dato del catálogo',
      );
      await this.respuestaRepo.save(
        this.respuestaRepo.create({
          consultaRapidaId: consulta.id,
          costo: 0,
          detalle: describirDato(filtro),
        }),
      );
    }
    return this.findOneFor(consulta.id, user);
  }
}
