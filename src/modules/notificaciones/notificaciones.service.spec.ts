import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Usuario } from '../../entities/usuario.entity';
import { Investigador } from '../../entities/investigador.entity';
import { NotificacionesService } from './notificaciones.service';
import { MailService } from './mail.service';
import { TelegramService } from './telegram.service';

/** Los avisos se envían en segundo plano: espera a que terminen. */
const esperar = () => new Promise((r) => setImmediate(r));

describe('NotificacionesService', () => {
  let mail: { enviar: jest.Mock };
  let telegram: { enviar: jest.Mock };
  let usuarios: { findOne: jest.Mock };
  let investigadores: { findOne: jest.Mock };
  let servicio: NotificacionesService;

  beforeEach(() => {
    mail = { enviar: jest.fn().mockResolvedValue(undefined) };
    telegram = { enviar: jest.fn().mockResolvedValue(undefined) };
    usuarios = {
      findOne: jest.fn().mockResolvedValue({
        id: 10,
        nombres: 'Sol',
        mail: 'sol@x.bo',
        telegramId: '555',
      }),
    };
    investigadores = {
      findOne: jest.fn().mockResolvedValue({
        id: 2,
        nombre: 'Ana',
        correo: 'ana@aru.bo',
        usuario: { telegramId: null },
      }),
    };
    const dataSource = {
      getRepository: (e: unknown) =>
        e === Usuario
          ? usuarios
          : e === Investigador
            ? investigadores
            : undefined,
    };
    servicio = new NotificacionesService(
      mail as unknown as MailService,
      telegram as unknown as TelegramService,
      dataSource as unknown as DataSource,
      { get: () => 'https://jacha.aru.bo' } as unknown as ConfigService,
    );
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('consultaAsignada avisa al investigador por correo y Telegram con enlace al ticket', async () => {
    servicio.consultaAsignada('complejas', 5, 2, 'Resumen', 'JA-2026-0005');
    await esperar();
    expect(investigadores.findOne).toHaveBeenCalledWith({
      where: { id: 2 },
      relations: ['usuario'],
    });
    expect(mail.enviar).toHaveBeenCalledWith(
      'ana@aru.bo',
      'Ticket JA-2026-0005: nueva consulta compleja asignada',
      'Hola Ana:\n\nResumen\n\nVer el ticket: https://jacha.aru.bo/consultations/complejas/5',
    );
    expect(telegram.enviar).toHaveBeenCalledWith(
      null,
      'Ticket JA-2026-0005: nueva consulta compleja asignada\n\nResumen',
    );
  });

  it('consultaAsignada sin investigador no hace nada', async () => {
    servicio.consultaAsignada('filtros', 5, null, 'x');
    await esperar();
    expect(investigadores.findOne).not.toHaveBeenCalled();
    expect(mail.enviar).not.toHaveBeenCalled();
  });

  it('consultaRespondida avisa al solicitante; sin código usa #id y sin detalle un texto por defecto', async () => {
    servicio.consultaRespondida('filtros', 9, 10, null);
    await esperar();
    expect(mail.enviar).toHaveBeenCalledWith(
      'sol@x.bo',
      'Ticket #9: tu consulta con filtro fue respondida',
      expect.stringContaining('Ya tienes la respuesta a tu consulta.'),
    );
    expect(telegram.enviar).toHaveBeenCalledWith(
      '555',
      expect.stringContaining('Ticket #9'),
    );
  });

  it('si el destinatario no existe no envía nada', async () => {
    usuarios.findOne.mockResolvedValue(null);
    servicio.avisarUsuario(99, 'a', 'b', 'rapidas', 1);
    await esperar();
    expect(mail.enviar).not.toHaveBeenCalled();
  });

  it('un fallo de envío nunca se propaga: solo se registra', async () => {
    mail.enviar.mockRejectedValue(new Error('SMTP caído'));
    const warn = jest.spyOn(Logger.prototype, 'warn');
    expect(() =>
      servicio.avisarUsuario(10, 'a', 'b', 'rapidas', 1),
    ).not.toThrow();
    await esperar();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('SMTP caído'));
  });

  it('bienvenida envía el correo con el enlace de ingreso', async () => {
    servicio.bienvenida({ nombres: 'Sol', mail: 'sol@x.bo' });
    await esperar();
    expect(mail.enviar).toHaveBeenCalledWith(
      'sol@x.bo',
      'Bienvenido a Jacha Aru',
      expect.stringContaining('https://jacha.aru.bo/login'),
    );
  });
});
