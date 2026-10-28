import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';

/**
 * Envío de correo por SMTP. Sin SMTP_HOST configurado, solo registra el mensaje.
 * En el despliegue inicial apunta a Mailpit, que captura los correos sin enviarlos.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    this.from = config.get<string>(
      'SMTP_FROM',
      'Jacha Aru <no-responder@jacha-aru.local>',
    );
    this.transport = host
      ? createTransport({
          host,
          port: Number(config.get('SMTP_PORT', 587)),
          secure: config.get('SMTP_SECURE') === 'true',
          auth: config.get('SMTP_USER')
            ? { user: config.get('SMTP_USER'), pass: config.get('SMTP_PASS') }
            : undefined,
        })
      : null;
  }

  get habilitado(): boolean {
    return this.transport !== null;
  }

  async enviar(para: string, asunto: string, texto: string): Promise<void> {
    if (!this.transport) {
      this.logger.log(`Correo no configurado; se omite "${asunto}"`);
      return;
    }
    await this.transport.sendMail({
      from: this.from,
      to: para,
      subject: asunto,
      text: texto,
      html: this.html(asunto, texto),
    });
  }

  private html(asunto: string, texto: string): string {
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const parrafos = esc(texto)
      .split('\n\n')
      .map((p) => `<p style="margin:0 0 12px">${p.replace(/\n/g, '<br>')}</p>`)
      .join('');
    return `<div style="font-family:Arial,sans-serif;color:#3e3f3c;max-width:560px">
      <div style="background:#bf480e;color:#fff;padding:14px 18px;font-weight:bold">Jacha Aru · Fundación ARU</div>
      <div style="padding:18px;border:1px solid #f6e2d9"><h2 style="margin:0 0 12px;font-size:18px">${esc(asunto)}</h2>${parrafos}</div>
    </div>`;
  }
}
