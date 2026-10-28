import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  configureApp(app);
  app.enableShutdownHooks();

  // Swagger API Documentation
  const config = new DocumentBuilder()
    .setTitle('Jacha Aru API')
    .setDescription(
      'API de Jacha Aru («gran voz» en aymara), la plataforma de Fundación ARU para solicitar, ' +
        'gestionar y responder consultas de datos estadísticos de Bolivia.',
    )
    .setVersion('1.0')
    .addTag('auth', 'Authentication endpoints')
    .addTag('usuarios', 'User management')
    .addTag('categorias', 'Research categories')
    .addTag('temas', 'Research themes')
    .addTag('indicadores', 'Statistical indicators')
    .addTag('investigadores', 'Researcher profiles')
    .addTag('filtros', 'Data filters')
    .addTag('consultations', 'Consultation management')
    .addTag('data', 'Data sources and years')
    .addTag('catalogo', 'Exploración pública del catálogo estadístico')
    .addTag('fichas-metodologicas', 'Fichas metodológicas')
    .addTag('relaciones', 'Relaciones del catálogo')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Jacha Aru API Documentation',
    customfavIcon: 'https://nestjs.com/img/logo-small.svg',
    customCss: '.swagger-ui .topbar { display: none }',
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  logger.log(`🚀 Jacha Aru API is running on: http://localhost:${port}`);
  logger.log(
    `📖 API Documentation available at: http://localhost:${port}/api/docs`,
  );
  logger.log(`📖 Environment: ${process.env.NODE_ENV || 'development'}`);
}
bootstrap().catch((err) => {
  console.error('No se pudo iniciar la API', err);
  process.exit(1);
});
