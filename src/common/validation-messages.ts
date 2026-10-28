import { BadRequestException, ValidationError } from '@nestjs/common';

/** Mensajes en español para las restricciones de class-validator usadas en los DTO. */
const MENSAJES: Record<string, (campo: string, c: string) => string> = {
  isEmail: (f) => `${f} debe ser un correo electrónico válido`,
  isString: (f) => `${f} debe ser texto`,
  isNotEmpty: (f) => `${f} es obligatorio`,
  isInt: (f) => `${f} debe ser un número entero`,
  isNumber: (f) => `${f} debe ser un número`,
  isArray: (f) => `${f} debe ser una lista`,
  isEnum: (f) => `${f} no tiene un valor permitido`,
  isDateString: (f) => `${f} debe ser una fecha (AAAA-MM-DD)`,
  isUrl: (f) =>
    `${f} debe ser una dirección web que empiece con http:// o https://`,
  minLength: (f, c) =>
    `${f} debe tener al menos ${/(\d+)/.exec(c)?.[1] ?? ''} caracteres`,
  maxLength: (f, c) =>
    `${f} debe tener como máximo ${/(\d+)/.exec(c)?.[1] ?? ''} caracteres`,
  min: (f, c) =>
    `${f} debe ser mayor o igual a ${/(-?[\d.]+)/.exec(c)?.[1] ?? ''}`,
  whitelistValidation: (f) => `El campo ${f} no está permitido`,
};

function aplanar(errores: ValidationError[], padre = ''): string[] {
  return errores.flatMap((e) => {
    const campo = padre ? `${padre}.${e.property}` : e.property;
    const propios = Object.entries(e.constraints ?? {}).map(
      ([regla, original]) =>
        MENSAJES[regla] ? MENSAJES[regla](campo, original) : original,
    );
    return [...propios, ...aplanar(e.children ?? [], campo)];
  });
}

export const validationExceptionFactory = (errores: ValidationError[]) =>
  new BadRequestException(aplanar(errores));
