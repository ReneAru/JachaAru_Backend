import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Límite simple en memoria de preguntas por cliente (usuario o IP), para que
 * nadie acapare el modelo, que en un servidor sin GPU atiende de a una.
 */
export class LimitePreguntas {
  private registros = new Map<string, number[]>();

  constructor(
    private maximo: number,
    private ventanaMs: number,
  ) {}

  verificar(clave: string): void {
    const ahora = Date.now();
    const recientes = (this.registros.get(clave) ?? []).filter(
      (t) => ahora - t < this.ventanaMs,
    );
    if (recientes.length >= this.maximo) {
      throw new HttpException(
        'Hiciste muchas preguntas seguidas. Espera unos minutos e intenta de nuevo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recientes.push(ahora);
    this.registros.set(clave, recientes);
    if (this.registros.size > 10_000) this.limpiar(ahora);
  }

  private limpiar(ahora: number): void {
    for (const [clave, tiempos] of this.registros) {
      if (tiempos.every((t) => ahora - t >= this.ventanaMs)) {
        this.registros.delete(clave);
      }
    }
  }
}
