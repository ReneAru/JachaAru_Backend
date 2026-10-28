import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Filtro } from '../../entities/filtro.entity';
import { Indicador } from '../../entities/indicador.entity';
import { OpcionesQueryDto, SerieQueryDto } from './catalogo.dto';

export interface Opcion {
  id: number;
  nombre: string;
}

const uniq = (items: Opcion[]): Opcion[] =>
  [...new Map(items.map((o) => [o.id, o])).values()].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es'),
  );

/**
 * Navegación del catálogo a partir de los filtros existentes: cada nivel solo
 * ofrece opciones para las que realmente hay datos.
 */
@Injectable()
export class CatalogoService {
  constructor(
    @InjectRepository(Filtro) private filtroRepo: Repository<Filtro>,
    @InjectRepository(Indicador) private indicadorRepo: Repository<Indicador>,
  ) {}

  private baseQuery() {
    return this.filtroRepo
      .createQueryBuilder('f')
      .innerJoinAndSelect('f.categoria', 'categoria')
      .innerJoinAndSelect('f.tema', 'tema')
      .innerJoinAndSelect('f.indicador', 'indicador')
      .innerJoinAndSelect('f.desegregacion', 'desegregacion')
      .innerJoinAndSelect('desegregacion.tipoDesegregacion', 'tipo')
      .innerJoinAndSelect('f.year', 'year')
      .innerJoinAndSelect('f.fuente', 'fuente')
      .leftJoinAndSelect('f.fichaMetodologica', 'ficha');
  }

  async opciones(q: OpcionesQueryDto) {
    const qb = this.baseQuery();
    if (q.categoriaId) qb.andWhere('f.categoriaId = :categoriaId', q);
    if (q.temaId) qb.andWhere('f.temaId = :temaId', q);
    if (q.indicadorId) qb.andWhere('f.indicadorId = :indicadorId', q);
    if (q.tipoDesegregacionId)
      qb.andWhere(
        'desegregacion.tipoDesegregacionId = :tipoDesegregacionId',
        q,
      );
    if (q.desegregacionId)
      qb.andWhere('f.desegregacionId = :desegregacionId', q);
    if (q.yearId) qb.andWhere('f.yearId = :yearId', q);
    const filtros = await qb.getMany();

    const opciones = {
      categorias: uniq(
        filtros.map((f) => ({
          id: f.categoria.id,
          nombre: f.categoria.categoria,
        })),
      ),
      temas: uniq(filtros.map((f) => ({ id: f.tema.id, nombre: f.tema.tema }))),
      indicadores: uniq(
        filtros.map((f) => ({
          id: f.indicador.id,
          nombre: f.indicador.indicador,
        })),
      ),
      tiposDesegregacion: uniq(
        filtros.map((f) => ({
          id: f.desegregacion.tipoDesegregacion.id,
          nombre: f.desegregacion.tipoDesegregacion.tipoDesg,
        })),
      ),
      desegregaciones: uniq(
        filtros.map((f) => ({
          id: f.desegregacion.id,
          nombre: f.desegregacion.desagregacion,
        })),
      ),
      years: uniq(
        filtros.map((f) => ({ id: f.year.id, nombre: String(f.year.year) })),
      ).sort((a, b) => Number(b.nombre) - Number(a.nombre)),
      fuentes: uniq(
        filtros.map((f) => ({ id: f.fuente.id, nombre: f.fuente.fuente })),
      ),
    };
    // Con la combinación completa elegida, se devuelven los filtros concretos para crear la consulta.
    const completa = q.indicadorId && q.desegregacionId && q.yearId;
    return {
      ...opciones,
      filtros: completa ? filtros.map((f) => this.resumenFiltro(f)) : [],
    };
  }

  /** Valores de un indicador por año, para una desagregación. */
  async serie(q: SerieQueryDto) {
    const indicador = await this.indicadorRepo.findOne({
      where: { id: q.indicadorId },
    });
    if (!indicador)
      throw new NotFoundException(`Indicador ${q.indicadorId} no encontrado`);

    const filtros = await this.baseQuery()
      .where('f.indicadorId = :indicadorId', q)
      .andWhere('f.desegregacionId = :desegregacionId', q)
      .orderBy('year.year', 'ASC')
      .getMany();

    return {
      indicador: {
        id: indicador.id,
        nombre: indicador.indicador,
        unidad: indicador.unidad,
        descripcion: indicador.descripcion,
      },
      puntos: filtros.map((f) => ({
        filtroId: f.id,
        anio: f.year.year,
        valor: f.valor,
        fuente: f.fuente.fuente,
      })),
    };
  }

  /** Lista de indicadores con su ubicación en el catálogo y su cobertura. */
  async indicadores() {
    const rows: {
      id: number;
      nombre: string;
      unidad: string | null;
      descripcion: string | null;
      codigo: string | null;
      categoria: string;
      categoriaId: number;
      tema: string;
      temaId: number;
      fuentes: string;
      desde: number;
      hasta: number;
      valores: string;
      desegregaciones: string;
    }[] = await this.filtroRepo.query(`
      SELECT i.id, i.indicador AS nombre, i.unidad, i.descripcion, i.codigo,
             c.categoria, c.id AS "categoriaId", t.tema, t.id AS "temaId",
             string_agg(DISTINCT fu.fuente, ', ') AS fuentes,
             MIN(y.year) AS desde, MAX(y.year) AS hasta,
             COUNT(*) FILTER (WHERE f.valor IS NOT NULL) AS valores,
             json_agg(DISTINCT jsonb_build_object('id', d.id, 'nombre', d.desagregacion, 'tipo', td."tipoDesg"))::text AS desegregaciones
        FROM filtro f
        JOIN indicador i ON i.id = f.indicador_id AND i."deletedAt" IS NULL
        JOIN categoria c ON c.id = f.categoria_id AND c."deletedAt" IS NULL
        JOIN tema t ON t.id = f.tema_id AND t."deletedAt" IS NULL
        JOIN fuente fu ON fu.id = f.fuente_id
        JOIN year y ON y.id = f.year_id
        JOIN desegregacion d ON d.id = f.desegregacion_id
        JOIN tipo_desegregacion td ON td.id = d.tipo_desegregacion_id
       WHERE f."deletedAt" IS NULL
       GROUP BY i.id, c.id, t.id
       ORDER BY c.categoria, t.tema, i.indicador`);
    return rows.map((r) => ({
      ...r,
      desde: Number(r.desde),
      hasta: Number(r.hasta),
      valores: Number(r.valores),
      desegregaciones: JSON.parse(r.desegregaciones) as {
        id: number;
        nombre: string;
        tipo: string;
      }[],
    }));
  }

  async resumen() {
    const [r]: Record<string, string>[] = await this.filtroRepo.query(`
      SELECT (SELECT COUNT(*) FROM categoria WHERE "deletedAt" IS NULL) AS categorias,
             (SELECT COUNT(*) FROM tema WHERE "deletedAt" IS NULL) AS temas,
             (SELECT COUNT(*) FROM indicador WHERE "deletedAt" IS NULL) AS indicadores,
             (SELECT COUNT(*) FROM filtro WHERE "deletedAt" IS NULL AND valor IS NOT NULL) AS valores,
             (SELECT COUNT(*) FROM fuente WHERE "deletedAt" IS NULL) AS fuentes,
             (SELECT COUNT(*) FROM investigador WHERE "deletedAt" IS NULL) AS investigadores,
             (SELECT MIN(year) FROM year) AS desde,
             (SELECT MAX(year) FROM year) AS hasta`);
    return Object.fromEntries(
      Object.entries(r).map(([k, v]) => [k, v === null ? null : Number(v)]),
    );
  }

  private resumenFiltro(f: Filtro) {
    return {
      id: f.id,
      valor: f.valor,
      unidad: f.indicador.unidad,
      indicador: f.indicador.indicador,
      desagregacion: f.desegregacion.desagregacion,
      anio: f.year.year,
      fuente: f.fuente.fuente,
      fuenteUrl: f.fuente.url,
      ficha: f.fichaMetodologica
        ? {
            titulo: f.fichaMetodologica.titulo,
            descripcion: f.fichaMetodologica.descripcion,
          }
        : null,
    };
  }
}
