import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { CategoriasModule } from './modules/categorias/categorias.module';
import { TemasModule } from './modules/temas/temas.module';
import { IndicadoresModule } from './modules/indicadores/indicadores.module';
import { ConsultationsModule } from './modules/consultations/consultations.module';
import { DataModule } from './modules/data/data.module';
import { InvestigadoresModule } from './modules/investigadores/investigadores.module';
import { FiltrosModule } from './modules/filtros/filtros.module';
import { CatalogoModule } from './modules/catalogo/catalogo.module';
import { RelacionesModule } from './modules/relaciones/relaciones.module';
import { FichasModule } from './modules/fichas/fichas.module';
import { NotificacionesModule } from './modules/notificaciones/notificaciones.module';
import { AsistenteModule } from './modules/asistente/asistente.module';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { validateEnv } from './config/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DatabaseModule,
    AuthModule,
    NotificacionesModule,
    UsuariosModule,
    CategoriasModule,
    TemasModule,
    IndicadoresModule,
    ConsultationsModule,
    DataModule,
    InvestigadoresModule,
    FiltrosModule,
    CatalogoModule,
    RelacionesModule,
    FichasModule,
    AsistenteModule,
  ],
  controllers: [AppController],
  providers: [
    // El orden importa: primero se identifica al usuario, luego se revisan sus roles.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
