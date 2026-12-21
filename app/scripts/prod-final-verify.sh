#!/usr/bin/env bash
# 正式站台最終驗收
set -euo pipefail
export XDG_RUNTIME_DIR="/run/user/1000"

echo "=== [1/5] 服務狀態 ==="
echo -n "cts-web: "; systemctl --user is-active cts-web.service
echo -n "cts-web enabled: "; systemctl --user is-enabled cts-web.service
echo -n "nginx: "; systemctl is-active nginx
echo -n "nginx enabled: "; systemctl is-enabled nginx
echo -n "postgresql: "; systemctl is-active postgresql
echo -n "fail2ban: "; systemctl is-active fail2ban
echo -n "certbot.timer: "; systemctl is-active certbot.timer
echo -n "ufw: "; sudo -n ufw status | head -1

echo "=== [2/5] fail2ban jail 實際運作 ==="
sudo -n fail2ban-client status sshd 2>&1 | head -10

echo "=== [3/5] 監聽埠 ==="
sudo -n ss -ltnp 2>/dev/null | grep -E ':(22|80|443|3300|5432)\b' || true

echo "=== [4/5] 資源 ==="
free -h | head -3
df -h / | tail -1
ps -o pid,rss,cmd -C node --no-headers 2>/dev/null | head -5 || true

echo "=== [5/5] 開機自動啟動確認 ==="
systemctl --user show cts-web.service -p WantedBy --value
sudo -n loginctl show-user ctech | grep -i linger

echo "=== 資料庫連線（以應用帳號驗證）==="
DB_PASS="$(cat /tmp/ctech-db-password)"
PGPASSWORD="$DB_PASS" psql -h 127.0.0.1 -U chinatech -d chinatech_cn -tAc "
  SELECT 'products='||count(*) FROM products
  UNION ALL SELECT 'brands='||count(*) FROM brands
  UNION ALL SELECT 'media='||count(*) FROM media
  UNION ALL SELECT 'materials='||count(*) FROM electronic_materials
  UNION ALL SELECT 'users='||count(*) FROM users;"

echo "=== FINAL_VERIFY_DONE ==="
