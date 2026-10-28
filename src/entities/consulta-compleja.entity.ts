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
import { RespuestaConsultaCompleja } from './respuesta-consulta-compleja.entity';

@Entity('consulta_compleja')
export class ConsultaCompleja extends BaseEntity {
  @Column({ type: 'varchar', length: 1000 })
  consulta: string;

  @Column({ name: 'categoria_id', type: 'int', nullable: true })
  categoriaId: number | null;

  @Column({ name: 'usuario_id' })
  usuarioId: number;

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

  @ManyToOne(() => Usuario, (usuario) => usuario.consultasComplejas)
  @JoinColumn({ name: 'usuario_id' })
  usuario: Usuario;

  @ManyToOne(
    () => Investigador,
    (investigador) => investigador.consultasComplejas,
  )
  @JoinColumn({ name: 'investigador_id' })
  investigador: Investigador;

  @OneToMany(
    () => RespuestaConsultaCompleja,
    (respuesta) => respuesta.consultaCompleja,
  )
  respuestas: RespuestaConsultaCompleja[];
}
