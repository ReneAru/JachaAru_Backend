import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { Request, Response } from 'express';

/** Errores de PostgreSQL que corresponden a un problema del cliente, no del servidor. */
const PG_ERRORS: Record<string, { status: number; message: string }> = {
  '23505': { status: HttpStatus.CONFLICT, message: 'El registro ya existe' },
  '23503': {
    status: HttpStatus.CONFLICT,
    message: 'El registro está relacionado con otros datos',
  },
  '22P02': {
    status: HttpStatus.BAD_REQUEST,
    message: 'Formato de dato inválido',
  },
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Error interno del servidor';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      // Siempre un texto o una lista de textos (errores de validación).
      message =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message ??
            exception.message);
    } else if (
      exception instanceof QueryFailedError &&
      PG_ERRORS[(exception as QueryFailedError & { code?: string }).code ?? '']
    ) {
      ({ status, message } =
        PG_ERRORS[(exception as QueryFailedError & { code: string }).code]);
    }

    const line = `${request.method} ${request.url} → ${status}`;
    if (status >= 500) {
      this.logger.error(
        line,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(`${line} ${JSON.stringify(message)}`);
    }

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message,
    });
  }
}
