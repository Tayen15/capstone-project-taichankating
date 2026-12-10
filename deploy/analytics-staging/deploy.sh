#!/usr/bin/env bash
# Jalankan DI SERVER, dari folder paket ini:  ./deploy.sh   (rollback: ./deploy.sh <tag-lama>)
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "File .env belum ada. Jalankan: cp .env.example .env && chmod 600 .env, lalu isi." >&2
  exit 1
fi
if ! grep -Eq '^AUTH_SECRET=.{32,}' .env; then
  echo "Isi AUTH_SECRET di .env (sama dengan API, minimal 32 karakter)." >&2
  exit 1
fi
if ! grep -Eq '^(ANALYTICS_DATABASE_URL|DATABASE_URL)=.+' .env; then
  echo "Isi ANALYTICS_DATABASE_URL di .env." >&2
  exit 1
fi

if [[ $# -ge 1 ]]; then
  tag="$1"
else
  archive="$(ls -t taichan-analytics-*.tar.gz 2>/dev/null | head -1 || true)"
  [[ -n "$archive" ]] || { echo "Tidak ada file taichan-analytics-*.tar.gz di folder ini." >&2; exit 1; }
  echo "Memuat image dari $archive ..."
  docker load -i "$archive"
  tag="${archive#taichan-analytics-}"
  tag="${tag%.tar.gz}"
fi

export IMAGE_TAG="$tag"
echo "Menjalankan taichan-analytics:$IMAGE_TAG ..."
docker compose up -d --remove-orphans

echo -n "Menunggu healthy"
for _ in $(seq 1 30); do
  status="$(docker inspect -f '{{.State.Health.Status}}' taichan-analytics-staging 2>/dev/null || echo starting)"
  if [[ "$status" == "healthy" ]]; then
    echo " OK"
    curl -fsS "http://127.0.0.1:${HOST_PORT:-3101}/health" && echo
    exit 0
  fi
  [[ "$status" == "unhealthy" ]] && break
  echo -n "."
  sleep 3
done
echo
echo "Container belum sehat. Log terakhir:" >&2
docker logs --tail 50 taichan-analytics-staging >&2
exit 1
