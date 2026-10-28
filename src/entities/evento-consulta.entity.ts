import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Usuario } from './usuario.entity';

/** Registro de quién hizo qué en un ticket. */
@Entity('evento_consulta')
@Index(['tipo', 'consultaId'])
export class EventoConsulta extends BaseEntity {
  @Column({ type: 'varchar', length: 10 })
  tipo: string;

  @Column({ name: 'consulta_id' })
  consultaId: number;

  @Column({ name: 'actor_id', type: 'int', nullable: true })
  actorId: number | null;

  @ManyToOne(() => Usuario, { nullable: true })
  @JoinColumn({ name: 'actor_id' })
  actor: Usuario | null;

  @Column({ type: 'varchar', length: 40 })
  accion: string;

  @Column({ type: 'text', nullable: true })
  detalle: string | null;
}
