import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuario } from '../../entities/usuario.entity';
import { MailService } from './mail.service';
import { TelegramService } from './telegram.service';
import { NotificacionesService } from './notificaciones.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Usuario])],
  providers: [MailService, TelegramService, NotificacionesService],
  exports: [NotificacionesService, TelegramService, MailService],
})
export class NotificacionesModule {}
