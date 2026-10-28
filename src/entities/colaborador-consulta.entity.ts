import { Entity, Column, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Investigador } from './investigador.entity';

/** Investigador que colabora en un ticket además del responsable. */
@Entity('colaborador_consulta')
@Unique(['tipo', 'consultaId', 'investigadorId'])
export class ColaboradorConsulta extends BaseEntity {
  @Column({ type: 'varchar', length: 10 })
  tipo: string;

  @Column({ name: 'consulta_id' })
  consultaId: number;

  @Column({ name: 'investigador_id' })
  investigadorId: number;

  @ManyToOne(() => Investigador)
  @JoinColumn({ name: 'investigador_id' })
  investigador: Investigador;
}
