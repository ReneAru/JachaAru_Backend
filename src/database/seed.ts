/**
 * Carga inicial: usuario administrador y catálogo estadístico de Bolivia
 * (datos/catalogo.json, descargado de INE, Banco Mundial y CEPALSTAT).
 * Es idempotente: puede ejecutarse varias veces sin duplicar registros.
 *
 * Uso: npm run seed   (requiere ADMIN_EMAIL y ADMIN_PASSWORD)
 */
import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import * as bcrypt from 'bcrypt';
import {
  DataSource,
  EntityManager,
  EntityTarget,
  ObjectLiteral,
} from 'typeorm';
import { buildDataSourceOptions } from './data-source';
import {
  Categoria,
  Tema,
  Indicador,
  IndicadorTema,
  Fuente,
  Year,
  FuenteYear,
  TipoDesegregacion,
  Desegregacion,
  YearDesegregacion,
  TipoDesegregacionIndicador,
  FichaMetodologica,
  FichaFuente,
  Filtro,
  Usuario,
  Rol,
} from '../entities';

interface Catalogo {
  categorias: { nombre: string }[];
  temas: { nombre: string; categoria: string }[];
  fuentes: { nombre: string; nombreCompleto: string; url: string }[];
  tiposDesagregacion: { nombre: string; valores: string[] }[];
  indicadores: {
    codigo: string;
    nombre: string;
    unidad: string;
    frecuencia: string;
    temas: string[];
    fuente: string;
    fichaMetodologica: string;
    urlFuente: string;
  }[];
  valores: {
    indicador: string;
    tipoDesagregacion: string;
    desagregacion: string;
    anio: number;
    valor: number;
  }[];
}

/** Busca por clave natural y crea solo si no existe. */
async function upsert<T extends ObjectLiteral>(
  em: EntityManager,
  entity: EntityTarget<T>,
  where: Partial<T>,
  extra: Partial<T> = {},
): Promise<T> {
  const repo = em.getRepository(entity);
  const found = await repo.findOne({ where: where as never });
  if (found) {
    if (Object.keys(extra).length)
      await repo.update(found.id as number, extra as never);
    return { ...found, ...extra };
  }
  const nuevo = repo.create({ ...where, ...extra } as never) as unknown as T;
  return repo.save(nuevo);
}

async function seedAdmin(em: EntityManager) {
  const mail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const pass = process.env.ADMIN_PASSWORD;
  if (!mail || !pass || pass.length < 10) {
    throw new Error(
      'Defina ADMIN_EMAIL y ADMIN_PASSWORD (mínimo 10 caracteres) para crear el administrador',
    );
  }
  const repo = em.getRepository(Usuario);
  if (await repo.exists({ where: { mail }, withDeleted: true })) {
    console.log(`Administrador ${mail}: ya existe`);
    return;
  }
  await repo.save(
    repo.create({
      nombres: 'Administrador',
      apellidos: 'Fundación ARU',
      mail,
      rol: Rol.ADMIN,
      pass: await bcrypt.hash(pass, 10),
    }),
  );
  console.log(`Administrador ${mail}: creado`);
}

async function seedCatalogo(em: EntityManager, c: Catalogo) {
  const categorias = new Map<string, Categoria>();
  for (const x of c.categorias)
    categorias.set(
      x.nombre,
      await upsert(em, Categoria, { categoria: x.nombre }),
    );

  const temas = new Map<string, Tema>();
  for (const x of c.temas) {
    temas.set(
      x.nombre,
      await upsert(em, Tema, {
        tema: x.nombre,
        categoriaId: categorias.get(x.categoria)!.id,
      }),
    );
  }

  const fuentes = new Map<string, Fuente>();
  for (const x of c.fuentes) {
    fuentes.set(
      x.nombre,
      await upsert(
        em,
        Fuente,
        { fuente: x.nombre },
        { nombreCompleto: x.nombreCompleto, url: x.url },
      ),
    );
  }

  const tipos = new Map<string, TipoDesegregacion>();
  const desags = new Map<string, Desegregacion>();
  for (const t of c.tiposDesagregacion) {
    const tipo = await upsert(em, TipoDesegregacion, { tipoDesg: t.nombre });
    tipos.set(t.nombre, tipo);
    for (const v of t.valores) {
      desags.set(
        `${t.nombre}|${v}`,
        await upsert(em, Desegregacion, {
          desagregacion: v,
          tipoDesegregacionId: tipo.id,
        }),
      );
    }
  }

  const years = new Map<number, Year>();
  for (const anio of [...new Set(c.valores.map((v) => v.anio))].sort()) {
    years.set(anio, await upsert(em, Year, { year: anio }));
  }

  const indicadores = new Map<
    string,
    { ind: Indicador; ficha: FichaMetodologica; tema: Tema; fuente: Fuente }
  >();
  for (const x of c.indicadores) {
    const ind = await upsert(
      em,
      Indicador,
      { codigo: x.codigo },
      {
        indicador: x.nombre,
        unidad: x.unidad,
        descripcion: x.fichaMetodologica,
      },
    );
    const fuente = fuentes.get(x.fuente)!;
    const ficha = await upsert(
      em,
      FichaMetodologica,
      { titulo: `Ficha: ${x.nombre}` },
      {
        descripcion: x.fichaMetodologica,
        metodologia: `Datos descargados de: ${x.urlFuente}`,
        fuente_datos: fuente.fuente,
        periodicidad: x.frecuencia,
        version: 1,
      },
    );
    await upsert(em, FichaFuente, {
      fuenteId: fuente.id,
      fichaMetodologicaId: ficha.id,
    });
    for (const t of x.temas)
      await upsert(em, IndicadorTema, {
        indicadorId: ind.id,
        temaId: temas.get(t)!.id,
      });
    // El filtro guarda un solo tema: se usa el principal (el primero de la lista).
    indicadores.set(x.codigo, {
      ind,
      ficha,
      tema: temas.get(x.temas[0])!,
      fuente,
    });
  }

  let nuevos = 0;
  const filtroRepo = em.getRepository(Filtro);
  for (const v of c.valores) {
    const i = indicadores.get(v.indicador)!;
    const tipo = tipos.get(v.tipoDesagregacion)!;
    const desag = desags.get(`${v.tipoDesagregacion}|${v.desagregacion}`)!;
    const year = years.get(v.anio)!;
    await upsert(em, TipoDesegregacionIndicador, {
      indicadorId: i.ind.id,
      tipoDesegregacionId: tipo.id,
    });
    await upsert(em, FuenteYear, { fuenteId: i.fuente.id, yearId: year.id });
    await upsert(em, YearDesegregacion, {
      desegregacionId: desag.id,
      yearId: year.id,
    });

    const where = {
      indicadorId: i.ind.id,
      desegregacionId: desag.id,
      yearId: year.id,
      fuenteId: i.fuente.id,
    };
    const existente = await filtroRepo.findOne({ where });
    if (existente) {
      if (existente.valor !== v.valor)
        await filtroRepo.update(existente.id, { valor: v.valor });
    } else {
      await filtroRepo.save(
        filtroRepo.create({
          ...where,
          categoriaId: i.tema.categoriaId,
          temaId: i.tema.id,
          fichaMetodologicaId: i.ficha.id,
          valor: v.valor,
        }),
      );
      nuevos++;
    }
  }
  console.log(
    `Catálogo: ${c.indicadores.length} indicadores, ${c.valores.length} valores (${nuevos} nuevos)`,
  );
}

async function main() {
  const ds = new DataSource(buildDataSourceOptions());
  await ds.initialize();
  await ds.runMigrations();
  const catalogo = JSON.parse(
    readFileSync(join(process.cwd(), 'datos', 'catalogo.json'), 'utf8'),
  ) as Catalogo;
  await ds.transaction(async (em) => {
    await seedAdmin(em);
    await seedCatalogo(em, catalogo);
  });
  await ds.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
