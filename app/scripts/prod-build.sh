#!/usr/bin/env bash
# 正式站台建置（npm ci + importmap/types + next build）
set -euo pipefail

APP_DIR="/home/ctech/chinatech-cn/app"
RUN_AS="sudo -n -u ctech env HOME=/home/ctech PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

cd "$APP_DIR"

echo "=== [1/3] npm ci ==="
$RUN_AS npm ci --include=dev --no-audit --no-fund 2>&1 | tail -4

echo "=== [2/3] generate importmap + types ==="
$RUN_AS npm run generate:importmap 2>&1 | tail -3
$RUN_AS npm run generate:types 2>&1 | tail -3

echo "=== [3/3] next build ==="
$RUN_AS NODE_OPTIONS="--no-deprecation --max-old-space-size=3000" npm run build 2>&1 | tail -30

echo "=== BUILD_DONE ==="
