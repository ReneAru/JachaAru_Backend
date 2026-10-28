import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ConsultaRapida,
  ConsultaFiltro,
  ConsultaCompleja,
  RespuestaConsultaRapida,
  RespuestaConsultaFiltro,
  RespuestaConsultaCompleja,
  Filtro,
  Categoria,
  Investigador,
} from '../../entities';
import { ConsultaRapidaService } from './consulta-rapida.service';
import { ConsultaFiltroService } from './consulta-filtro.service';
import { ConsultaComplejaService } from './consulta-compleja.service';
import { AsignacionService } from './asignacion.service';
import { VencimientosService } from './vencimientos.service';
import { ConsultaRapidaController } from './consulta-rapida.controller';
import { ConsultaFiltroController } from './consulta-filtro.controller';
import { ConsultaComplejaController } from './consulta-compleja.controller';
import { ResumenController } from './resumen.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ConsultaRapida,
      ConsultaFiltro,
      ConsultaCompleja,
      RespuestaConsultaRapida,
      RespuestaConsultaFiltro,
      RespuestaConsultaCompleja,
      Filtro,
      Categoria,
      Investigador,
    ]),
  ],
  // ResumenController va primero para que /consultations/resumen no choque con otras rutas.
  controllers: [
    ResumenController,
    ConsultaRapidaController,
    ConsultaFiltroController,
    ConsultaComplejaController,
  ],
  providers: [
    ConsultaRapidaService,
    ConsultaFiltroService,
    ConsultaComplejaService,
    AsignacionService,
    VencimientosService,
  ],
  exports: [
    ConsultaRapidaService,
    ConsultaFiltroService,
    ConsultaComplejaService,
  ],
})
export class ConsultationsModule {}
