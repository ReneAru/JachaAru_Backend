import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';
import { validationExceptionFactory } from './common/validation-messages';

/** Configuración global compartida por main.ts y las pruebas e2e. */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  // Prefijo /api para todas las rutas: el frontend y la API comparten dominio detrás de nginx.
  app.setGlobalPrefix('api');
  // CORS solo para los orígenes configurados (CORS_ORIGINS separado por comas).
  const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim());
  app.enableCors({ origin: origins });
}
