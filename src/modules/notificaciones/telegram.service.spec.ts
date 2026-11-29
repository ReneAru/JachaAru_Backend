import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Usuario } from '../../entities/usuario.entity';
import { TelegramService } from './telegram.service';

/**
 * Vinculación de cuentas por enlace firmado (HMAC) con vencimiento.
 * Se prueba sin red: se reemplaza fetch y se invoca el procesamiento de un
 * mensaje entrante directamente.
 */
describe('TelegramService', () => {
  const fetchOriginal = global.fetch;
  let fetchMock: jest.Mock;
  let usuarios: { update: jest.Mock };

  beforeEach(() => {
    fetchMock = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ ok: true, result: {} }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    usuarios = { update: jest.fn().mockResolvedValue(undefined) };
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.restoreAllMocks();
  });

  const crear = (token?: string, secreto = 'secreto') => {
    const config = {
      get: () => token,
      getOrThrow: () => secreto,
    } as unknown as ConfigService;
    const s = new TelegramService(
      config,
      usuarios as unknown as Repository<Usuario>,
    );
    // Simula un bot ya iniciado (getMe respondió).
    if (token)
      (s as unknown as { botUsername: string }).botUsername = 'jacha_bot';
    return s;
  };

  const procesar = (s: TelegramService, text?: string) =>
    (s as unknown as { procesar(u: unknown): Promise<void> }).procesar({
      update_id: 1,
      message: { chat: { id: 777 }, text },
    });

  const textosEnviados = () =>
    fetchMock.mock.calls
      .filter(([url]) => (url as string).endsWith('/sendMessage'))
      .map(
        ([, init]) =>
          JSON.parse((init as RequestInit).body as string).text as string,
      );

  const inicio = (enlace: string) =>
    `/start ${new URL(enlace).searchParams.get('start')}`;

  it('sin token está deshabilitado: no genera enlaces ni envía mensajes', async () => {
    const s = crear(undefined);
    expect(s.habilitado).toBe(false);
    expect(s.enlaceVinculacion(1)).toBeNull();
    await s.enviar('123', 'hola');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('el enlace firmado vincula la cuenta del usuario con su chat', async () => {
    const s = crear('TOKEN');
    const enlace = s.enlaceVinculacion(42)!;
    expect(enlace).toMatch(
      /^https:\/\/t\.me\/jacha_bot\?start=u42_\d+_[A-Za-z0-9_-]{24}$/,
    );
    await procesar(s, inicio(enlace));
    expect(usuarios.update).toHaveBeenCalledWith(42, { telegramId: '777' });
    expect(textosEnviados()[0]).toMatch(/quedó vinculada/);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.telegram.org/botTOKEN/sendMessage',
    );
  });

  it('rechaza un enlace manipulado (otro usuario con la misma firma)', async () => {
    const s = crear('TOKEN');
    const manipulado = inicio(s.enlaceVinculacion(42)!).replace('u42_', 'u43_');
    await procesar(s, manipulado);
    expect(usuarios.update).not.toHaveBeenCalled();
    expect(textosEnviados()[0]).toMatch(/venció o no es válido/);
  });

  it('rechaza un enlace firmado con otro secreto', async () => {
    const enlace = crear('TOKEN', 'otro').enlaceVinculacion(42)!;
    await procesar(crear('TOKEN'), inicio(enlace));
    expect(usuarios.update).not.toHaveBeenCalled();
  });

  it('rechaza un enlace vencido (más de una hora)', async () => {
    jest.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') });
    try {
      const s = crear('TOKEN');
      const enlace = s.enlaceVinculacion(42)!;
      jest.setSystemTime(new Date('2026-01-01T01:00:01Z'));
      await procesar(s, inicio(enlace));
      expect(usuarios.update).not.toHaveBeenCalled();
      expect(textosEnviados()[0]).toMatch(/venció/);
    } finally {
      jest.useRealTimers();
    }
  });

  it('a cualquier otro texto responde con instrucciones; sin texto lo ignora', async () => {
    const s = crear('TOKEN');
    await procesar(s, 'hola');
    expect(textosEnviados()[0]).toMatch(/Vincular Telegram/);
    fetchMock.mockClear();
    await procesar(s, undefined);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('enviar sin chat vinculado no llama a la API', async () => {
    await crear('TOKEN').enviar(null, 'hola');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('un error de la API de Telegram se propaga con su descripción', async () => {
    fetchMock.mockResolvedValue({
      json: () => Promise.resolve({ ok: false, description: 'chat not found' }),
    });
    await expect(crear('TOKEN').enviar('1', 'x')).rejects.toThrow(
      'chat not found',
    );
  });
});
