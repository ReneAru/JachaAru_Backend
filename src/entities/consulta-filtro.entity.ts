import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  AfterLoad,
} from 'typeorm';
import { BaseEntity } from './base.entity';
import { EstadoConsulta } from './consulta-estado';
import { Prioridad } from './ticket';
import { Usuario } from './usuario.entity';
import { Investigador } from './investigador.entity';
import { Filtro } from './filtro.entity';
import { RespuestaConsultaFiltro } from './respuesta-consulta-filtro.entity';

@Entity('consulta_filtro')
export class ConsultaFiltro extends BaseEntity {
  @Column({ name: 'usuario_id' })
  usuarioId: number;

  @Column({ name: 'filtro_id' })
  filtroId: number;

  @Column({ name: 'investigador_id', type: 'int', nullable: true })
  investigadorId: number | null;

  /** Código de ticket visible, p. ej. JA-2025-0042. */
  @Column({ type: 'varchar', length: 20, nullable: true, unique: true })
  codigo: string | null;

  @Column({ type: 'enum', enum: Prioridad, default: Prioridad.MEDIA })
  prioridad: Prioridad;

  /** Fecha de entrega comprometida por el equipo de investigación. */
  @Column({ name: 'fecha_compromiso', type: 'date', nullable: true })
  fechaCompromiso: string | null;

  @Column({ name: 'alerta_vencida', type: 'boolean', default: false })
  alertaVencida: boolean;

  /** Abierta y con la fecha comprometida ya pasada (calculado al leer). */
  vencida: boolean;

  @AfterLoad()
  calcularVencida() {
    const hoy = new Date().toISOString().slice(0, 10);
    this.vencida =
      [EstadoConsulta.PENDIENTE, EstadoConsulta.EN_PROCESO].includes(
        this.estado,
      ) &&
      !!this.fechaCompromiso &&
      String(this.fechaCompromiso) < hoy;
  }

  @Column({
    type: 'enum',
    enum: EstadoConsulta,
    default: EstadoConsulta.PENDIENTE,
  })
  estado: EstadoConsulta;

  @Column({ name: 'start_date', type: 'date' })
  startDate: Date;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: Date;

  @ManyToOne(() => Usuario, (usuario) => usuario.consultasFiltros)
  @JoinColumn({ name: 'usuario_id' })
  usuario: Usuario;

  @ManyToOne(() => Filtro, (filtro) => filtro.consultasFiltros)
  @JoinColumn({ name: 'filtro_id' })
  filtro: Filtro;

  @ManyToOne(
    () => Investigador,
    (investigador) => investigador.consultasFiltros,
  )
  @JoinColumn({ name: 'investigador_id' })
  investigador: Investigador;

  @OneToMany(
    () => RespuestaConsultaFiltro,
    (respuesta) => respuesta.consultaFiltro,
  )
  respuestas: RespuestaConsultaFiltro[];
}
