import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHmac, timingSafeEqual } from 'crypto';
import { Usuario } from '../../entities/usuario.entity';

const API = 'https://api.telegram.org';
const VIGENCIA_ENLACE_S = 60 * 60; // 1 hora

interface Update {
  update_id: number;
  message?: {
    chat: { id: number };
    text?: string;
    from?: { first_name?: string };
  };
}

/**
 * Bot de Telegram por long polling (no requiere dominio ni webhook).
 * El usuario vincula su cuenta abriendo t.me/<bot>?start=<código firmado>.
 */
@Injectable()
export class TelegramService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(TelegramService.name);
  private readonly token?: string;
  private readonly secret: string;
  private botUsername: string | null = null;
  private activo = false;
  private offset = 0;

  constructor(
    config: ConfigService,
    @InjectRepository(Usuario) private usuarios: Repository<Usuario>,
  ) {
    this.token = config.get<string>('TELEGRAM_BOT_TOKEN') || undefined;
    this.secret = config.getOrThrow<string>('JWT_SECRET');
  }

  get habilitado(): boolean {
    return Boolean(this.token && this.botUsername);
  }

  get bot(): string | null {
    return this.botUsername;
  }

  async onApplicationBootstrap(): Promise<void> {
    if (!this.token) {
      this.logger.log(
        'TELEGRAM_BOT_TOKEN no configurado; el bot está desactivado',
      );
      return;
    }
    try {
      const me = await this.call<{ username: string }>('getMe', {});
      this.botUsername = me.username;
      this.activo = true;
      this.logger.log(`Bot de Telegram activo: @${me.username}`);
      void this.poll();
    } catch (e) {
      this.logger.error(
        `No se pudo iniciar el bot de Telegram: ${(e as Error).message}`,
      );
    }
  }

  onApplicationShutdown(): void {
    this.activo = false;
  }

  /** Enlace de vinculación firmado y con vencimiento para un usuario. */
  enlaceVinculacion(usuarioId: number): string | null {
    if (!this.habilitado) return null;
    const exp = Math.floor(Date.now() / 1000) + VIGENCIA_ENLACE_S;
    return `https://t.me/${this.botUsername}?start=u${usuarioId}_${exp}_${this.firma(usuarioId, exp)}`;
  }

  async enviar(
    chatId: string | null | undefined,
    texto: string,
  ): Promise<void> {
    if (!this.habilitado || !chatId) return;
    await this.call('sendMessage', {
      chat_id: chatId,
      text: texto,
      disable_web_page_preview: true,
    });
  }

  private firma(usuarioId: number, exp: number): string {
    return createHmac('sha256', this.secret)
      .update(`tg:${usuarioId}:${exp}`)
      .digest('base64url')
      .slice(0, 24);
  }

  private async poll(): Promise<void> {
    while (this.activo) {
      try {
        const updates = await this.call<Update[]>('getUpdates', {
          offset: this.offset,
          timeout: 30,
        });
        for (const u of updates) {
          this.offset = u.update_id + 1;
          await this.procesar(u).catch((e) =>
            this.logger.warn(`Mensaje no procesado: ${(e as Error).message}`),
          );
        }
      } catch (e) {
        this.logger.warn(`Error consultando Telegram: ${(e as Error).message}`);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }

  private async procesar(u: Update): Promise<void> {
    const msg = u.message;
    if (!msg?.text) return;
    const chatId = String(msg.chat.id);
    const m = /^\/start u(\d+)_(\d+)_([A-Za-z0-9_-]{24})$/.exec(
      msg.text.trim(),
    );

    if (!m) {
      await this.enviar(
        chatId,
        'Hola. Para recibir avisos de Jacha Aru, abre tu perfil en la plataforma y usa el botón «Vincular Telegram».',
      );
      return;
    }
    const [, id, exp, firma] = m;
    const esperada = Buffer.from(this.firma(Number(id), Number(exp)));
    const valida =
      esperada.length === firma.length &&
      timingSafeEqual(esperada, Buffer.from(firma));
    if (!valida || Number(exp) < Date.now() / 1000) {
      await this.enviar(
        chatId,
        'El enlace venció o no es válido. Genera uno nuevo desde tu perfil.',
      );
      return;
    }
    await this.usuarios.update(Number(id), { telegramId: chatId });
    await this.enviar(
      chatId,
      '¡Listo! Tu cuenta de Jacha Aru quedó vinculada. Te avisaremos aquí cuando tus consultas avancen.',
    );
  }

  private async call<T>(
    method: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    const res = await fetch(`${API}/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(40_000),
    });
    const data = (await res.json()) as {
      ok: boolean;
      result: T;
      description?: string;
    };
    if (!data.ok)
      throw new Error(data.description ?? `Telegram ${method} falló`);
    return data.result;
  }
}
