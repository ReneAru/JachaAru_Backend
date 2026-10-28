import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Usuario } from '../../entities/usuario.entity';
import { Investigador } from '../../entities/investigador.entity';
import { MailService } from './mail.service';
import { TelegramService } from './telegram.service';

export type TipoConsulta = 'rapidas' | 'filtros' | 'complejas';

const NOMBRE_TIPO: Record<TipoConsulta, string> = {
  rapidas: 'consulta rápida',
  filtros: 'consulta con filtro',
  complejas: 'consulta compleja',
};

/**
 * Avisos por correo y Telegram sobre el ciclo de vida de las consultas.
 * Nunca interrumpe la operación principal: los errores solo se registran.
 */
@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger(NotificacionesService.name);
  private readonly appUrl: string;

  constructor(
    private mail: MailService,
    private telegram: TelegramService,
    private dataSource: DataSource,
    config: ConfigService,
  ) {
    this.appUrl = config.get<string>('APP_URL', 'http://localhost:5173');
  }

  /** Avisa al investigador asignado que tiene una consulta nueva. */
  consultaAsignada(
    tipo: TipoConsulta,
    consultaId: number,
    investigadorId: number | null | undefined,
    resumen: string,
  ): void {
    if (!investigadorId) return;
    void this.run(async () => {
      const inv = await this.dataSource
        .getRepository(Investigador)
        .findOne({ where: { id: investigadorId }, relations: ['usuario'] });
      if (!inv) return;
      const asunto = `Nueva ${NOMBRE_TIPO[tipo]} asignada (#${consultaId})`;
      const texto = `Hola ${inv.nombre}:\n\nSe te asignó una ${NOMBRE_TIPO[tipo]}.\n\n${resumen}\n\nRevísala en ${this.appUrl}/consultations/${tipo}/${consultaId}`;
      await Promise.all([
        this.mail.enviar(inv.correo, asunto, texto),
        this.telegram.enviar(
          inv.usuario?.telegramId,
          `${asunto}\n\n${resumen}`,
        ),
      ]);
    });
  }

  /** Avisa al solicitante que su consulta fue respondida. */
  consultaRespondida(
    tipo: TipoConsulta,
    consultaId: number,
    usuarioId: number,
    detalle?: string | null,
  ): void {
    void this.run(async () => {
      const u = await this.dataSource
        .getRepository(Usuario)
        .findOne({ where: { id: usuarioId } });
      if (!u) return;
      const asunto = `Tu ${NOMBRE_TIPO[tipo]} #${consultaId} fue respondida`;
      const cuerpo = detalle ? `\n\n${detalle}` : '';
      const texto = `Hola ${u.nombres}:\n\nYa tienes la respuesta a tu ${NOMBRE_TIPO[tipo]}.${cuerpo}\n\nVer detalle: ${this.appUrl}/consultations/${tipo}/${consultaId}`;
      await Promise.all([
        this.mail.enviar(u.mail, asunto, texto),
        this.telegram.enviar(u.telegramId, `${asunto}${cuerpo}`),
      ]);
    });
  }

  /** Correo de bienvenida al registrarse. */
  bienvenida(usuario: Pick<Usuario, 'nombres' | 'mail'>): void {
    void this.run(() =>
      this.mail.enviar(
        usuario.mail,
        'Bienvenido a Jacha Aru',
        `Hola ${usuario.nombres}:\n\nTu cuenta en Jacha Aru, la plataforma de consultas de datos de Fundación ARU, está lista.\n\nIngresa en ${this.appUrl}/login`,
      ),
    );
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (e) {
      this.logger.warn(
        `No se pudo enviar una notificación: ${(e as Error).message}`,
      );
    }
  }
}
