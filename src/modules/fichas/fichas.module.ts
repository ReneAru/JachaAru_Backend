import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FichaMetodologica, Filtro } from '../../entities';
import { FichasController } from './fichas.controller';
import { FichasService } from './fichas.service';

@Module({
  imports: [TypeOrmModule.forFeature([FichaMetodologica, Filtro])],
  controllers: [FichasController],
  providers: [FichasService],
})
export class FichasModule {}
