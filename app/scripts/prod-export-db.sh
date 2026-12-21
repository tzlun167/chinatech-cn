#!/usr/bin/env bash
# 匯出開發機 PostgreSQL 資料（chinatech_cn）為可還原的純 SQL dump
# 不含密碼、不含 pg_hba 設定
set -euo pipefail

PROJECT_DIR="/home/dev/project/chinatech-cn/app"
ENV_FILE="${PROJECT_DIR}/.env"
DUMP_FILE="/tmp/chinatech_cn_dump.sql"

DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '"'"'" | sed "s|${USER}@||")"

echo "=== 匯出 schema + data ==="
PGPASSWORD="$(grep -E '^DATABASE_URL=' "$ENV_FILE" | head -1 | cut -d= -f2- | sed -E 's|.*://[^:]+:([^@]+)@.*|\1|')" \
  pg_dump -h 127.0.0.1 -U chinatech -d chinatech_cn \
  --no-owner --no-privileges --clean --if-exists \
  -f "$DUMP_FILE"

echo "=== 驗證 dump ==="
ls -lh "$DUMP_FILE"
sha256sum "$DUMP_FILE"
grep -c "CREATE TABLE" "$DUMP_FILE" || true
echo "=== DUMP_DONE ==="
