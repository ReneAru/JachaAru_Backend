import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildDataSourceOptions } from './data-source';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      // Las migraciones pendientes se aplican al iniciar la API.
      useFactory: () => ({ ...buildDataSourceOptions(), migrationsRun: true }),
    }),
  ],
})
export class DatabaseModule {}
