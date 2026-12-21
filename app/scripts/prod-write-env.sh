#!/usr/bin/env bash
# 產生正式主機的 .env（含資料庫密碼、Payload secret、正式網址）
# 幂等：重跑會保留既有 PAYLOAD_SECRET（避免已登入 session 失效）
set -euo pipefail

APP_DIR="/home/ctech/chinatech-cn/app"
ENV_FILE="${APP_DIR}/.env"
DB_PASS_FILE="/tmp/ctech-db-password"
SECRET_FILE="/tmp/ctech-payload-secret"

DB_PASS="$(cat "$DB_PASS_FILE")"

if [ ! -f "$SECRET_FILE" ]; then
  python3 -c "import secrets; print(secrets.token_hex(32))" > "$SECRET_FILE"
  chmod 600 "$SECRET_FILE"
fi
PAYLOAD_SECRET="$(cat "$SECRET_FILE")"

if [ -f "$ENV_FILE" ]; then
  EXISTING_SECRET="$(grep -E '^PAYLOAD_SECRET=' "$ENV_FILE" | head -1 | cut -d= -f2- || true)"
  if [ -n "$EXISTING_SECRET" ]; then
    PAYLOAD_SECRET="$EXISTING_SECRET"
    echo "沿用既有 PAYLOAD_SECRET"
  else
    cp -a "$ENV_FILE" "${ENV_FILE}.bak-$(date +%Y%m%d-%H%M%S)"
  fi
else
  echo "新建立 .env"
fi

cat > "$ENV_FILE" <<EOF
# chinatech-cn 正式站台環境變數（192.168.1.16 / 202.39.243.213）
# 產生時間：$(date '+%Y-%m-%d %H:%M:%S %Z')

DATABASE_URL=postgres://chinatech:${DB_PASS}@127.0.0.1:5432/chinatech_cn

PAYLOAD_SECRET=${PAYLOAD_SECRET}

NEXT_PUBLIC_SERVER_URL=https://chinatech-cn.com

# Umami 監控：正式站台尚未接入公開 Umami，先留空避免載入 localhost
NEXT_PUBLIC_UMAMI_SCRIPT_URL=
NEXT_PUBLIC_UMAMI_WEBSITE_ID=
EOF

chmod 600 "$ENV_FILE"

echo "=== 驗證 ==="
ls -la "$ENV_FILE"
echo "KEYS:"
grep -oE '^[A-Z_]+=' "$ENV_FILE"
echo "DB_PASS_SHA256=$(sha256sum "$DB_PASS_FILE" | cut -d' ' -f1)"
echo "SECRET_SHA256=$(sha256sum "$SECRET_FILE" | cut -d' ' -f1)"
echo "=== ENV_DONE ==="
