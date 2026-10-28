import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { join } from 'path';

/**
 * Configuración única de TypeORM: la usan la aplicación, la CLI de migraciones y el seed.
 * El esquema se gestiona solo con migraciones (synchronize desactivado).
 */
export function buildDataSourceOptions(
  env: NodeJS.ProcessEnv = process.env,
): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: parseInt(env.DB_PORT ?? '5432', 10),
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    entities: [join(__dirname, '..', 'entities', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    synchronize: false,
    logging: env.DB_LOGGING === 'true',
    ssl: env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false,
  };
}

export default new DataSource(buildDataSourceOptions());
