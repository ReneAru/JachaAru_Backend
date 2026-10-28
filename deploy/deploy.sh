#!/usr/bin/env bash
# Construye las imágenes en local, las sube al servidor y levanta los servicios.
# Uso: deploy/deploy.sh [host-ssh]   (por defecto: breick-prod)
set -euo pipefail

HOST="${1:-breick-prod}"
DIR=/opt/jacha-aru
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
VERSION="$(date +%Y%m%d%H%M)"

echo "→ Construyendo imágenes $VERSION"
docker build -t "jacha-aru-api:$VERSION" "$ROOT/JachaAru_Backend"
docker build -t "jacha-aru-web:$VERSION" "$ROOT/JachaAru_FrontEnd"

echo "→ Subiendo imágenes a $HOST"
docker save "jacha-aru-api:$VERSION" "jacha-aru-web:$VERSION" | gzip | ssh "$HOST" 'gunzip | docker load'

echo "→ Instalando en $HOST:$DIR"
ssh "$HOST" "mkdir -p $DIR && chmod 700 $DIR"
scp -q "$ROOT/JachaAru_Backend/deploy/docker-compose.yml" "$ROOT/JachaAru_Backend/deploy/remote.sh" "$HOST:$DIR/"
ssh "$HOST" "bash $DIR/remote.sh $VERSION"
