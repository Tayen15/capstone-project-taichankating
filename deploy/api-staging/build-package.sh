#!/usr/bin/env bash
# Jalankan DI LAPTOP (root repo):  deploy/api-staging/build-package.sh [tag]
# Hasil: dist/taichan-api-staging-<tag>.tgz berisi image Docker (linux/amd64) + compose + env contoh
# + nginx + deploy.sh. Server tidak perlu git, bun, atau akses ke repo.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

sha="$(git rev-parse --short HEAD)"
dirty=""
if [[ -n "$(git status --porcelain -- apps/api packages/shared package.json bun.lock)" ]]; then
  dirty="-dirty"
  echo "PERINGATAN: ada perubahan belum di-commit di apps/api / shared; tag diberi akhiran -dirty." >&2
fi
tag="${1:-$sha$dirty}"
name="taichan-api-staging-$tag"
out="dist/$name"

rm -rf "$out" && mkdir -p "$out"
docker buildx build \
  --platform linux/amd64 \
  -f apps/api/Dockerfile \
  --build-arg VERSION="$tag" \
  --build-arg REVISION="$sha" \
  -t "taichan-api:$tag" \
  --load .

docker save "taichan-api:$tag" | gzip -9 > "$out/taichan-api-$tag.tar.gz"
cp deploy/api-staging/docker-compose.yml deploy/api-staging/.env.example \
  deploy/api-staging/deploy.sh deploy/api-staging/nginx-taichan-api-staging.conf \
  deploy/api-staging/README.md "$out/"
chmod +x "$out/deploy.sh"
(cd "$out" && shasum -a 256 "taichan-api-$tag.tar.gz" > SHA256SUMS)
# COPYFILE_DISABLE/--no-xattrs: jangan bawa metadata macOS (file ._*) ke server Linux.
COPYFILE_DISABLE=1 tar --no-xattrs -C dist -czf "dist/$name.tgz" "$name"

echo "Paket: dist/$name.tgz ($(du -h "dist/$name.tgz" | cut -f1))"
echo "Kirim: scp dist/$name.tgz asqara@100.69.80.100:~/server/apps/"
