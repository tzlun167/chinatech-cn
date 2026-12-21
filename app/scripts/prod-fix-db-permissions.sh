#!/usr/bin/env bash
# 修正還原後的資料表權限（dump 用 --no-owner，表 owner 仍是 postgres）
set -euo pipefail

DB_NAME="chinatech_cn"
DB_USER="chinatech"

echo "=== 現況 ==="
sudo -n -u postgres psql -d "$DB_NAME" -tAc "
  SELECT relname||' owner='||pg_get_userbyid(relowner)
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r' AND relname IN ('products','brands','media')
  ORDER BY relname;"

echo "=== 修正 owner 與權限 ==="
sudo -n -u postgres psql -v ON_ERROR_STOP=1 -d "$DB_NAME" <<SQL
DO \$\$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m')
  LOOP
    EXECUTE format('ALTER TABLE public.%I OWNER TO ${DB_USER}', r.relname);
  END LOOP;

  -- 獨立 sequence（無 linked table 的）才單獨改 owner
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        WHERE d.objid = c.oid AND d.deptype IN ('a','i')
      )
  LOOP
    EXECUTE format('ALTER SEQUENCE public.%I OWNER TO ${DB_USER}', r.relname);
  END LOOP;
END
\$\$;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO ${DB_USER};
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO ${DB_USER};
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO ${DB_USER};
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO ${DB_USER};
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO ${DB_USER};
SQL

echo "=== 驗證 ==="
sudo -n -u postgres psql -d "$DB_NAME" -tAc "
  SELECT relname||' owner='||pg_get_userbyid(relowner)
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r' AND relname IN ('products','brands','media')
  ORDER BY relname;"

DB_PASS="$(cat /tmp/ctech-db-password)"
PGPASSWORD="$DB_PASS" psql -h 127.0.0.1 -U "$DB_USER" -d "$DB_NAME" -tAc "
  SELECT 'products='||count(*) FROM products;" 2>&1 | head -5
echo "=== PERM_FIX_DONE ==="
