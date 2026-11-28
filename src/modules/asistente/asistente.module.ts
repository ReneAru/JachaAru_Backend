import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { FragmentoRag } from '../../entities/fragmento-rag.entity';
import { AsistenteController } from './asistente.controller';
import { AsistenteService } from './asistente.service';
import { PROVEEDOR_IA, crearProveedor } from './proveedores';

/** Asistente de IA con RAG sobre el catálogo y las consultas resueltas. */
@Module({
  imports: [TypeOrmModule.forFeature([FragmentoRag])],
  controllers: [AsistenteController],
  providers: [
    {
      provide: PROVEEDOR_IA,
      inject: [ConfigService],
      useFactory: crearProveedor,
    },
    AsistenteService,
  ],
})
export class AsistenteModule {}
