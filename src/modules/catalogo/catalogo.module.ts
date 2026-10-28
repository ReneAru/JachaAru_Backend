import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Filtro, Indicador } from '../../entities';
import { CatalogoController } from './catalogo.controller';
import { CatalogoService } from './catalogo.service';

@Module({
  imports: [TypeOrmModule.forFeature([Filtro, Indicador])],
  controllers: [CatalogoController],
  providers: [CatalogoService],
})
export class CatalogoModule {}
