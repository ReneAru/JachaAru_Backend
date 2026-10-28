# Jacha Aru — API

API de **Jacha Aru** («gran voz» en aymara), la plataforma de Fundación ARU para solicitar, gestionar y responder consultas de datos estadísticos de Bolivia.

- **Framework:** NestJS 11 + TypeScript
- **Base de datos:** PostgreSQL 16 con TypeORM 0.3 (esquema gestionado con migraciones)
- **Autenticación:** JWT con guard global, roles `usuario`, `investigador` y `admin`
- **Notificaciones:** correo por SMTP y bot de Telegram
- **Documentación interactiva:** Swagger en `/api/docs` (el JSON en `/api/docs-json` se puede importar en Postman)

## Puesta en marcha local

```bash
npm install
docker run -d --name jacha-pg -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=fundacion_aru_db -p 55432:5432 postgres:16-alpine
cp .env.example .env     # completar los valores
npm run seed             # aplica migraciones, crea el administrador y carga el catálogo
npm run start:dev        # http://localhost:3200/api
```

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | Sí | Conexión a PostgreSQL |
| `JWT_SECRET` | Sí | Mínimo 32 caracteres aleatorios; la API no arranca sin él |
| `JWT_EXPIRES_IN` | No | Vigencia del token (por defecto `24h`) |
| `PORT` | No | Puerto HTTP (por defecto 3000) |
| `CORS_ORIGINS` | No | Orígenes permitidos, separados por comas |
| `APP_URL` | No | URL del frontend, usada en los enlaces de las notificaciones |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Para el seed | Cuenta de administrador inicial |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM` | No | Correo saliente; sin `SMTP_HOST` los correos solo se registran |
| `TELEGRAM_BOT_TOKEN` | No | Token de @BotFather; vacío desactiva el bot |

## Scripts

| Script | Uso |
|---|---|
| `npm run start:dev` | Desarrollo con recarga |
| `npm run build` / `npm run start:prod` | Compilar y ejecutar |
| `npm run seed` | Migraciones + administrador + catálogo (idempotente) |
| `npm run migration:generate` | Generar una migración tras cambiar entidades |
| `npm run migration:run` | Aplicar migraciones (la API también las aplica al iniciar) |
| `npm run test:e2e` | Pruebas de punta a punta (requieren la base con el seed) |
| `npm run lint` | ESLint + Prettier |

## Roles y permisos

| Recurso | Público | Usuario | Investigador | Admin |
|---|---|---|---|---|
| Catálogo, investigadores, fichas (lectura) | ✓ | ✓ | ✓ | ✓ |
| Crear consultas, ver las propias, cancelarlas | | ✓ | ✓ | ✓ |
| Ver y responder las consultas asignadas | | | ✓ | ✓ |
| Catálogo (escritura), usuarios, investigadores, reasignar | | | | ✓ |

## Tipos de consulta

1. **Rápida:** el dato existe en el catálogo; se responde al instante y sin costo.
2. **Con filtro:** combinación del catálogo que un investigador procesa; se asigna automáticamente al investigador del área con menos consultas abiertas.
3. **Compleja:** pedido en texto libre; si se indica la categoría, también se asigna automáticamente.

Estados: `pendiente` → `en_proceso` → `respondida` (o `cancelada`). Al registrar una respuesta (costo, documento y detalle), la consulta pasa a `respondida` y se avisa al solicitante por correo y Telegram.

## Endpoints principales

Todas las rutas llevan el prefijo `/api`. La lista completa (110 endpoints) está en Swagger.

| Módulo | Rutas |
|---|---|
| Autenticación | `POST /auth/register`, `POST /auth/login` |
| Perfil | `GET/PUT /usuarios/me`, `PUT /usuarios/me/password`, `GET/DELETE /usuarios/me/telegram` |
| Catálogo | `GET /catalogo/resumen`, `/catalogo/indicadores`, `/catalogo/opciones`, `/catalogo/serie` |
| Consultas | `GET/POST /consultations/{rapidas,filtros,complejas}`, `GET/PUT/DELETE …/:id`, `POST …/:id/cancelar`, `GET/POST …/:id/respuestas`, `GET /consultations/resumen` |
| Investigadores | `GET /investigadores` (perfil público), `GET /investigadores/me/consultas`, CRUD de administrador |
| Administración del catálogo | CRUD de categorías, temas, indicadores, fuentes, años, desagregaciones, filtros y fichas metodológicas; relaciones entre ellos |

## Datos estadísticos

`datos/catalogo.json` contiene 34 indicadores y 766 valores de Bolivia (2010–2025) descargados del INE, el Banco Mundial y CEPALSTAT. `datos/FUENTES.md` documenta cada fuente y `datos/trazabilidad.json` indica de qué archivo y celda proviene cada valor.

## Despliegue

`deploy/deploy.sh` construye las imágenes, las sube por SSH y levanta `deploy/docker-compose.yml` (PostgreSQL, API y nginx con el frontend). DigitalOcean bloquea los puertos SMTP 25, 465 y 587; el correo usa el puerto alternativo 2525 del proveedor. La primera ejecución genera en el servidor un `.env` con secretos aleatorios.

```bash
deploy/deploy.sh breick-prod
```
