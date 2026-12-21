#!/usr/bin/env bash
# chinatech-cn 正式站台應用程式部署到 /home/ctech/chinatech-cn
# 幂等：rsync --delete 保持與來源一致；不含 .env 與 media（另行同步）
# ⚠️ media 必須排除：--delete 會把正式機的媒體目錄刪光，而來源端不含媒體檔
set -euo pipefail

APP_DIR="/home/ctech/chinatech-cn/app"
SRC_DIR="/tmp/cts-app-src"

echo "=== [1/3] 準備目錄 ==="
mkdir -p "$APP_DIR"
mkdir -p "$SRC_DIR"

echo "=== [2/3] rsync 程式碼 ==="
rsync -a --delete \
  --exclude '.env' \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude '.git' \
  --exclude 'media' \
  --exclude 'media/**' \
  "$SRC_DIR"/ "$APP_DIR"/

echo "=== [3/3] 驗證 ==="
ls -la "$APP_DIR" | head -20
test -f "$APP_DIR/package.json" && echo "package.json OK"
test -f "$APP_DIR/src/payload.config.ts" && echo "payload.config.ts OK"
echo -n "media 檔案數: "
find "$APP_DIR/media" -type f 2>/dev/null | wc -l
du -sh "$APP_DIR"
echo "=== CODE_SYNC_DONE ==="
