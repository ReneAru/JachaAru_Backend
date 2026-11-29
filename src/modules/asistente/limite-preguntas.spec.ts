import { HttpException, HttpStatus } from '@nestjs/common';
import { LimitePreguntas } from './limite-preguntas';

describe('LimitePreguntas', () => {
  const HORA = 60 * 60 * 1000;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') });
  });
  afterEach(() => jest.useRealTimers());

  const estado = (fn: () => void): number | null => {
    try {
      fn();
      return null;
    } catch (e) {
      return (e as HttpException).getStatus();
    }
  };

  it('permite hasta el máximo y responde 429 a la siguiente', () => {
    const limite = new LimitePreguntas(3, HORA);
    for (let i = 0; i < 3; i++) limite.verificar('ip:1');
    expect(estado(() => limite.verificar('ip:1'))).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(() => limite.verificar('ip:1')).toThrow(/muchas preguntas/);
  });

  it('cuenta por separado a cada cliente', () => {
    const limite = new LimitePreguntas(1, HORA);
    limite.verificar('u:1');
    expect(estado(() => limite.verificar('u:2'))).toBeNull();
    expect(estado(() => limite.verificar('ip:1.2.3.4'))).toBeNull();
    expect(estado(() => limite.verificar('u:1'))).toBe(429);
  });

  it('la ventana es deslizante: cada pregunta caduca al cumplir su ventana', () => {
    const limite = new LimitePreguntas(2, HORA);
    limite.verificar('a'); // t = 0
    jest.advanceTimersByTime(30 * 60 * 1000);
    limite.verificar('a'); // t = 30 min
    expect(estado(() => limite.verificar('a'))).toBe(429);

    jest.advanceTimersByTime(30 * 60 * 1000 - 1); // t = 60 min - 1 ms
    expect(estado(() => limite.verificar('a'))).toBe(429);

    jest.advanceTimersByTime(1); // t = 60 min: caduca la primera
    expect(estado(() => limite.verificar('a'))).toBeNull();
    expect(estado(() => limite.verificar('a'))).toBe(429);
  });

  it('las preguntas rechazadas no consumen cupo', () => {
    const limite = new LimitePreguntas(1, HORA);
    limite.verificar('a');
    for (let i = 0; i < 5; i++) estado(() => limite.verificar('a'));
    jest.advanceTimersByTime(HORA);
    expect(estado(() => limite.verificar('a'))).toBeNull();
  });

  it('con más de 10 000 clientes descarta los que ya no tienen preguntas recientes', () => {
    const limite = new LimitePreguntas(1, HORA);
    const registros = (
      limite as unknown as { registros: Map<string, number[]> }
    ).registros;
    for (let i = 0; i < 10_000; i++) limite.verificar(`viejo:${i}`);
    jest.advanceTimersByTime(HORA);
    limite.verificar('nuevo');
    expect(registros.size).toBe(1);
    expect(registros.has('nuevo')).toBe(true);
  });
});
