#!/usr/bin/env bash
# 將 SQL dump 還原到正式主機的 chinatech_cn 資料庫
# 幂等：dump 本身含 --clean --if-exists，可重複執行
set -euo pipefail

DUMP_FILE="/tmp/chinatech_cn_dump.sql"
DB_NAME="chinatech_cn"
DB_USER="chinatech"

echo "=== [1/3] 確認 dump 存在 ==="
test -f "$DUMP_FILE" || { echo "找不到 $DUMP_FILE"; exit 1; }
sha256sum "$DUMP_FILE"

echo "=== [2/3] 還原 ==="
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -d "$DB_NAME" < "$DUMP_FILE" > /tmp/dump-restore.log 2>&1 || {
  echo "還原失敗，記錄："
  tail -30 /tmp/dump-restore.log
  exit 1
}
tail -5 /tmp/dump-restore.log

echo "=== [3/3] 驗證 ==="
sudo -n -u postgres psql -d "$DB_NAME" -tAc "
  SELECT relname||'='||n_live_tup FROM pg_stat_user_tables
  WHERE relname IN ('brands','categories','products','media','inquiries','electronic-materials','users','pages')
  ORDER BY relname;"
echo "=== RESTORE_DONE ==="
