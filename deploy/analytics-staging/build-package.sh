#!/usr/bin/env bash
# Jalankan DI LAPTOP (root repo):  deploy/analytics-staging/build-package.sh [tag]
# Hasil: dist/taichan-analytics-staging-<tag>.tgz (image linux/amd64 + compose + env + nginx + deploy.sh).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

sha="$(git rev-parse --short HEAD)"
dirty=""
if [[ -n "$(git status --porcelain -- ds/api)" ]]; then
  dirty="-dirty"
  echo "PERINGATAN: ada perubahan belum di-commit di ds/api; tag diberi akhiran -dirty." >&2
fi
tag="${1:-$sha$dirty}"
name="taichan-analytics-staging-$tag"
out="dist/$name"

rm -rf "$out" && mkdir -p "$out"
docker buildx build --platform linux/amd64 \
  --label org.opencontainers.image.title=taichan-analytics \
  --label org.opencontainers.image.version="$tag" \
  --label org.opencontainers.image.revision="$sha" \
  -t "taichan-analytics:$tag" --load ds/api

docker save "taichan-analytics:$tag" | gzip -9 > "$out/taichan-analytics-$tag.tar.gz"
cp deploy/analytics-staging/docker-compose.yml deploy/analytics-staging/.env.example \
  deploy/analytics-staging/deploy.sh deploy/analytics-staging/nginx-taichan-analytics-staging.conf \
  deploy/analytics-staging/README.md "$out/"
chmod +x "$out/deploy.sh"
(cd "$out" && shasum -a 256 "taichan-analytics-$tag.tar.gz" > SHA256SUMS)
COPYFILE_DISABLE=1 tar --no-xattrs -C dist -czf "dist/$name.tgz" "$name"

echo "Paket: dist/$name.tgz ($(du -h "dist/$name.tgz" | cut -f1))"
echo "Kirim: scp dist/$name.tgz asqara@100.69.80.100:~/server/apps/"
