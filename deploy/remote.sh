#!/usr/bin/env bash
# Parte del despliegue que corre en el servidor. Uso: remote.sh <versión>
set -euo pipefail
VERSION="$1"
cd "$(dirname "$0")"

# IP pública: la de la ruta por defecto (hostname -I puede devolver la de Docker).
IP=$(ip route get 1.1.1.1 | awk '{for (i = 1; i <= NF; i++) if ($i == "src") print $(i + 1)}')

# Primera vez: .env con secretos aleatorios; nunca sale del servidor.
if [ ! -f .env ]; then
  rnd() { head -c 64 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c "$1"; }
  cat > .env <<ENV
VERSION=$VERSION
WEB_PORT=8470
DB_NAME=jacha_aru
DB_USERNAME=jacha
DB_PASSWORD=$(rnd 32)
JWT_SECRET=$(rnd 64)
JWT_EXPIRES_IN=24h
APP_URL=http://$IP:8470
CORS_ORIGINS=http://$IP:8470
ADMIN_EMAIL=admin@jacha-aru.local
ADMIN_PASSWORD=$(rnd 16)
SMTP_HOST=mailpit
SMTP_PORT=1025
SMTP_FROM="Jacha Aru <no-responder@jacha-aru.local>"
MAILPIT_UI_AUTH=correo:$(rnd 16)
TELEGRAM_BOT_TOKEN=
ENV
  chmod 600 .env
  echo "  .env creado con secretos nuevos"
fi
sed -i "s/^VERSION=.*/VERSION=$VERSION/" .env

docker compose up -d --remove-orphans </dev/null

echo "→ Esperando a la API"
for _ in $(seq 1 40); do
  if docker compose exec -T api wget -qO- http://127.0.0.1:3000/api/health </dev/null >/dev/null 2>&1; then break; fi
  sleep 3
done
docker compose exec -T api node dist/database/seed.js </dev/null

# Conserva solo las 2 últimas versiones de cada imagen.
for img in jacha-aru-api jacha-aru-web; do
  docker images "$img" --format '{{.Tag}}' | sort -r | tail -n +3 | xargs -r -I{} docker rmi "$img:{}" >/dev/null 2>&1 || true
done
docker compose ps </dev/null
echo "✓ Desplegado: http://$IP:$(grep '^WEB_PORT=' .env | cut -d= -f2)"
