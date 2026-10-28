import { Entity, Column, OneToMany } from 'typeorm';
import { BaseEntity } from './base.entity';
import { IndicadorTema } from './indicador-tema.entity';
import { TipoDesegregacionIndicador } from './tipo-desegregacion-indicador.entity';
import { Filtro } from './filtro.entity';

@Entity('indicador')
export class Indicador extends BaseEntity {
  @Column({ type: 'varchar', length: 150 })
  indicador: string;

  @Column({ type: 'varchar', length: 30, nullable: true, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  unidad: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string;

  @OneToMany(() => IndicadorTema, (indicadorTema) => indicadorTema.indicador)
  indicadorTemas: IndicadorTema[];

  @OneToMany(
    () => TipoDesegregacionIndicador,
    (tipoDesIndicador) => tipoDesIndicador.indicador,
  )
  tipoDesegregacionIndicadores: TipoDesegregacionIndicador[];

  @OneToMany(() => Filtro, (filtro) => filtro.indicador)
  filtros: Filtro[];
}
