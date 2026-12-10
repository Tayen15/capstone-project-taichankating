#!/usr/bin/env bash
# Jalankan DI SERVER, dari folder paket ini:  ./deploy.sh
# Memuat image dari taichan-api-*.tar.gz terbaru, lalu (re)start container dan menunggu healthy.
# Rollback: ./deploy.sh <tag-lama>   (image lama tetap tersimpan di docker)
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "File .env belum ada. Jalankan: cp .env.example .env && chmod 600 .env, lalu isi." >&2
  exit 1
fi
for key in DATABASE_URL AUTH_SECRET NGONLENIN_MERCHANT_ID NGONLENIN_API_KEY NGONLENIN_WEBHOOK_SECRET; do
  if ! grep -Eq "^${key}=.+" .env; then
    echo "Isi ${key} di .env dulu." >&2
    exit 1
  fi
done

if [[ $# -ge 1 ]]; then
  tag="$1"
else
  archive="$(ls -t taichan-api-*.tar.gz 2>/dev/null | head -1 || true)"
  if [[ -z "$archive" ]]; then
    echo "Tidak ada file taichan-api-*.tar.gz di folder ini." >&2
    exit 1
  fi
  echo "Memuat image dari $archive ..."
  docker load -i "$archive"
  tag="${archive#taichan-api-}"
  tag="${tag%.tar.gz}"
fi

export IMAGE_TAG="$tag"
echo "Menjalankan taichan-api:$IMAGE_TAG ..."
docker compose up -d --remove-orphans

echo -n "Menunggu healthy"
for _ in $(seq 1 30); do
  status="$(docker inspect -f '{{.State.Health.Status}}' taichan-api-staging 2>/dev/null || echo starting)"
  if [[ "$status" == "healthy" ]]; then
    echo " OK"
    curl -fsS "http://127.0.0.1:${HOST_PORT:-3100}/health" && echo
    exit 0
  fi
  if [[ "$status" == "unhealthy" ]]; then break; fi
  echo -n "."
  sleep 3
done
echo
echo "Container belum sehat. Log terakhir:" >&2
docker logs --tail 50 taichan-api-staging >&2
exit 1
