#!/usr/bin/env bash
# Dijalankan DI SERVER. Mengambil kode terbaru dari origin/main lalu rebuild.
# File .env server dan volume Docker (data DB & berkas) tidak tersentuh.
set -euo pipefail

cd "$(cd "$(dirname "$0")/.." && pwd)"

git fetch origin main
git reset --hard origin/main

docker compose up -d --build
docker image prune -f

docker compose ps
