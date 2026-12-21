#!/usr/bin/env bash
# 安裝正式站台依賴、產生 importmap/types、建立 systemd user service
set -euo pipefail

APP_DIR="/home/ctech/chinatech-cn/app"

echo "=== [1/5] 修正 .env 權限 ==="
sudo -n chown ctech:ctech "$APP_DIR/.env"
sudo -n chmod 600 "$APP_DIR/.env"
ls -la "$APP_DIR/.env"

echo "=== [2/5] npm ci ==="
cd "$APP_DIR"
sudo -n -u ctech env HOME=/home/ctech PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin \
  npm ci --omit=dev --no-audit --no-fund 2>&1 | tail -5
echo "production deps:"
sudo -n -u ctech env HOME=/home/ctech PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin \
  ls node_modules | wc -l

echo "=== [3/5] 需要 devDependencies 的建置步驟 ==="
sudo -n -u ctech env HOME=/home/ctech PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin \
  npm ci --include=dev --no-audit --no-fund 2>&1 | tail -5

echo "=== [4/5] generate:importmap + types ==="
sudo -n -u ctech env HOME=/home/ctech PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin \
  npm run generate:importmap 2>&1 | tail -5
sudo -n -u ctech env HOME=/home/ctech PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin \
  npm run generate:types 2>&1 | tail -5

echo "=== [5/5] next build ==="
sudo -n -u ctech env HOME=/home/ctech PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin \
  NODE_OPTIONS="--no-deprecation --max-old-space-size=3000" \
  npm run build 2>&1 | tail -35

echo "=== BUILD_DONE ==="
