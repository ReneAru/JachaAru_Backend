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
 * Avisos por correo y Telegram sobre el ciclo de vida de los tickets.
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

  /** Avisa a un investigador que se le asignó un ticket o que fue sumado como colaborador. */
  consultaAsignada(
    tipo: TipoConsulta,
    consultaId: number,
    investigadorId: number | null | undefined,
    resumen: string,
    codigo?: string | null,
  ): void {
    if (!investigadorId) return;
    const ticket = codigo ?? `#${consultaId}`;
    this.avisarInvestigador(
      investigadorId,
      `Ticket ${ticket}: nueva ${NOMBRE_TIPO[tipo]} asignada`,
      resumen,
      tipo,
      consultaId,
    );
  }

  /** Avisa al solicitante que su ticket fue respondido. */
  consultaRespondida(
    tipo: TipoConsulta,
    consultaId: number,
    usuarioId: number,
    detalle?: string | null,
    codigo?: string | null,
  ): void {
    const ticket = codigo ?? `#${consultaId}`;
    this.avisarUsuario(
      usuarioId,
      `Ticket ${ticket}: tu ${NOMBRE_TIPO[tipo]} fue respondida`,
      detalle ?? 'Ya tienes la respuesta a tu consulta.',
      tipo,
      consultaId,
    );
  }

  /** Aviso genérico a un usuario (correo y Telegram). */
  avisarUsuario(
    usuarioId: number,
    asunto: string,
    texto: string,
    tipo: TipoConsulta,
    consultaId: number,
  ): void {
    void this.run(async () => {
      const u = await this.dataSource
        .getRepository(Usuario)
        .findOne({ where: { id: usuarioId } });
      if (!u) return;
      const cuerpo = `Hola ${u.nombres}:\n\n${texto}\n\nVer el ticket: ${this.enlace(tipo, consultaId)}`;
      await Promise.all([
        this.mail.enviar(u.mail, asunto, cuerpo),
        this.telegram.enviar(u.telegramId, `${asunto}\n\n${texto}`),
      ]);
    });
  }

  /** Aviso genérico a un investigador (correo y, si vinculó su cuenta, Telegram). */
  avisarInvestigador(
    investigadorId: number,
    asunto: string,
    texto: string,
    tipo: TipoConsulta,
    consultaId: number,
  ): void {
    void this.run(async () => {
      const inv = await this.dataSource
        .getRepository(Investigador)
        .findOne({ where: { id: investigadorId }, relations: ['usuario'] });
      if (!inv) return;
      const cuerpo = `Hola ${inv.nombre}:\n\n${texto}\n\nVer el ticket: ${this.enlace(tipo, consultaId)}`;
      await Promise.all([
        this.mail.enviar(inv.correo, asunto, cuerpo),
        this.telegram.enviar(inv.usuario?.telegramId, `${asunto}\n\n${texto}`),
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

  private enlace(tipo: TipoConsulta, consultaId: number): string {
    return `${this.appUrl}/consultations/${tipo}/${consultaId}`;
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
