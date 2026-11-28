import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Tipo de registro del que proviene un fragmento (indicador, ficha, consulta…). */
export type OrigenFragmento = string;

/**
 * Fragmento de conocimiento del asistente de IA (RAG): un texto derivado del
 * catálogo o de una consulta resuelta, con su vector de embeddings.
 */
@Entity('fragmento_rag')
export class FragmentoRag {
  @PrimaryGeneratedColumn()
  id: number;

  /** Identificador estable del fragmento, p. ej. `indicador:12#0`. */
  @Column({ type: 'varchar', length: 80, unique: true })
  clave: string;

  @Column({ type: 'varchar', length: 20 })
  origen: OrigenFragmento;

  @Column({ name: 'origen_id' })
  origenId: number;

  @Column({ type: 'varchar', length: 300 })
  titulo: string;

  @Column({ type: 'text' })
  contenido: string;

  /** Huella del contenido y del modelo: si no cambia, no se recalcula el vector. */
  @Column({ type: 'varchar', length: 64 })
  huella: string;

  @Column({ type: 'real', array: true })
  embedding: number[];

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt: Date;
}
