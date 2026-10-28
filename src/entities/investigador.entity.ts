import { Entity, Column, OneToMany, OneToOne, JoinColumn } from 'typeorm';
import { Usuario } from './usuario.entity';
import { BaseEntity } from './base.entity';
import { InvestigadorArea } from './investigador-area.entity';
import { ConsultaCompleja } from './consulta-compleja.entity';
import { ConsultaFiltro } from './consulta-filtro.entity';

@Entity('investigador')
export class Investigador extends BaseEntity {
  @Column({ type: 'varchar', length: 50 })
  nombre: string;

  @Column({ type: 'varchar', length: 50 })
  apellido: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  correo: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  especialidad: string;

  @Column({ type: 'text', nullable: true })
  biografia: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  linkedin: string;

  @Column({ name: 'usuario_id', type: 'int', nullable: true, unique: true })
  usuarioId: number | null;

  @OneToOne(() => Usuario, { nullable: true })
  @JoinColumn({ name: 'usuario_id' })
  usuario: Usuario;

  @Column({ name: 'telegram_id', type: 'varchar', length: 50, nullable: true })
  telegramId: string;

  @OneToMany(
    () => InvestigadorArea,
    (investigadorArea) => investigadorArea.investigador,
  )
  investigadorAreas: InvestigadorArea[];

  @OneToMany(
    () => ConsultaCompleja,
    (consultaCompleja) => consultaCompleja.investigador,
  )
  consultasComplejas: ConsultaCompleja[];

  @OneToMany(
    () => ConsultaFiltro,
    (consultaFiltro) => consultaFiltro.investigador,
  )
  consultasFiltros: ConsultaFiltro[];
}
