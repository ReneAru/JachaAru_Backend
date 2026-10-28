import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityTarget, ObjectLiteral } from 'typeorm';
import {
  Indicador,
  Tema,
  TipoDesegregacion,
  Fuente,
  Year,
  Desegregacion,
  FichaMetodologica,
  IndicadorTema,
  TipoDesegregacionIndicador,
  FuenteYear,
  YearDesegregacion,
  FichaFuente,
} from '../../entities';

/** Definición de cada relación muchos a muchos del catálogo. */
interface Relacion {
  tabla: EntityTarget<ObjectLiteral>;
  a: { entidad: EntityTarget<ObjectLiteral>; campo: string; nombre: string };
  b: { entidad: EntityTarget<ObjectLiteral>; campo: string; nombre: string };
}

export const RELACIONES = {
  indicadorTema: {
    tabla: IndicadorTema,
    a: { entidad: Indicador, campo: 'indicadorId', nombre: 'Indicador' },
    b: { entidad: Tema, campo: 'temaId', nombre: 'Tema' },
  },
  indicadorTipo: {
    tabla: TipoDesegregacionIndicador,
    a: { entidad: Indicador, campo: 'indicadorId', nombre: 'Indicador' },
    b: {
      entidad: TipoDesegregacion,
      campo: 'tipoDesegregacionId',
      nombre: 'Tipo de desagregación',
    },
  },
  fuenteYear: {
    tabla: FuenteYear,
    a: { entidad: Fuente, campo: 'fuenteId', nombre: 'Fuente' },
    b: { entidad: Year, campo: 'yearId', nombre: 'Año' },
  },
  desegregacionYear: {
    tabla: YearDesegregacion,
    a: {
      entidad: Desegregacion,
      campo: 'desegregacionId',
      nombre: 'Desagregación',
    },
    b: { entidad: Year, campo: 'yearId', nombre: 'Año' },
  },
  fuenteFicha: {
    tabla: FichaFuente,
    a: { entidad: Fuente, campo: 'fuenteId', nombre: 'Fuente' },
    b: {
      entidad: FichaMetodologica,
      campo: 'fichaMetodologicaId',
      nombre: 'Ficha metodológica',
    },
  },
} satisfies Record<string, Relacion>;

export type NombreRelacion = keyof typeof RELACIONES;

/** Vincula y desvincula elementos del catálogo; las filas de enlace se borran físicamente. */
@Injectable()
export class RelacionesService {
  constructor(private dataSource: DataSource) {}

  async listar(rel: NombreRelacion, aId: number, relacionB: string) {
    const r: Relacion = RELACIONES[rel];
    await this.assertExiste(r.a, aId);
    return this.dataSource
      .getRepository(r.tabla)
      .find({ where: { [r.a.campo]: aId }, relations: [relacionB] });
  }

  async vincular(rel: NombreRelacion, aId: number, bId: number) {
    const r: Relacion = RELACIONES[rel];
    await this.assertExiste(r.a, aId);
    await this.assertExiste(r.b, bId);
    const repo = this.dataSource.getRepository(r.tabla);
    const where = { [r.a.campo]: aId, [r.b.campo]: bId };
    return (await repo.findOne({ where })) ?? repo.save(repo.create(where));
  }

  async desvincular(
    rel: NombreRelacion,
    aId: number,
    bId: number,
  ): Promise<void> {
    const r: Relacion = RELACIONES[rel];
    const result = await this.dataSource
      .getRepository(r.tabla)
      .delete({ [r.a.campo]: aId, [r.b.campo]: bId });
    if (!result.affected) throw new NotFoundException('La relación no existe');
  }

  private async assertExiste(lado: Relacion['a'], id: number) {
    if (
      !(await this.dataSource
        .getRepository(lado.entidad)
        .exists({ where: { id } }))
    ) {
      throw new NotFoundException(`${lado.nombre} ${id} no encontrado`);
    }
  }
}
