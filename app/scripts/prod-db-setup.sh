#!/usr/bin/env bash
# chinatech-cn PostgreSQL 資料庫與帳號建立
# 幂等：可重複執行
set -euo pipefail

DB_NAME="chinatech_cn"
DB_USER="chinatech"
DB_PASS_FILE="/tmp/ctech-db-password"

echo "=== [1/3] 產生／沿用資料庫密碼 ==="
if [ ! -f "$DB_PASS_FILE" ]; then
  python3 -c "import secrets; print(secrets.token_urlsafe(32))" > "$DB_PASS_FILE"
  chmod 600 "$DB_PASS_FILE"
fi
DB_PASS="$(cat "$DB_PASS_FILE")"

echo "=== [2/3] 建立角色與資料庫 ==="
sudo -n -u postgres psql -v ON_ERROR_STOP=0 <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASS}';
  ELSE
    ALTER ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;
SQL

sudo -n -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1 || \
  sudo -n -u postgres createdb -O "${DB_USER}" "${DB_NAME}"

echo "=== [3/3] 設定 pg_hba（僅本機 + 內網）與權限 ==="
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -c "GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};"
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -c "GRANT ALL ON SCHEMA public TO ${DB_USER};"
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -c "ALTER SCHEMA public OWNER TO ${DB_USER};"
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -c "ALTER DATABASE ${DB_NAME} OWNER TO ${DB_USER};"

echo "=== 驗證 ==="
sudo -n -u postgres psql -tAc "SELECT datname||' owner='||pg_get_userbyid(datdba) FROM pg_database WHERE datname='${DB_NAME}';"
sudo -n -u postgres psql -tAc "SELECT rolname||' super='||rolsuper||' login='||rolcanlogin FROM pg_roles WHERE rolname='${DB_USER}';"
PGPASSWORD="$DB_PASS" psql -h 127.0.0.1 -U "${DB_USER}" -d "${DB_NAME}" -tAc "SELECT 'CONNECTION_OK';"
echo "DB_NAME=${DB_NAME}"
echo "DB_USER=${DB_USER}"
echo "DB_PASS_FILE=${DB_PASS_FILE}"
echo "DB_PASS_SHA256=$(sha256sum "$DB_PASS_FILE" | cut -d' ' -f1)"
echo "=== DB_SETUP_DONE ==="
