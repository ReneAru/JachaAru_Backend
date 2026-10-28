import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Usuario } from './usuario.entity';

/** Mensaje de la conversación de un ticket entre el solicitante y los investigadores. */
@Entity('mensaje_consulta')
@Index(['tipo', 'consultaId'])
export class MensajeConsulta extends BaseEntity {
  @Column({ type: 'varchar', length: 10 })
  tipo: string;

  @Column({ name: 'consulta_id' })
  consultaId: number;

  @Column({ name: 'autor_id' })
  autorId: number;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'autor_id' })
  autor: Usuario;

  @Column({ type: 'text' })
  texto: string;
}
