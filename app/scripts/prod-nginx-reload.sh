#!/usr/bin/env bash
# 套用 nginx 站台設定並重新載入
set -euo pipefail

echo "=== [1/3] 確認設定檔與連結 ==="
ls -la /etc/nginx/sites-available/chinatech-cn
ls -la /etc/nginx/sites-enabled/chinatech-cn
sudo -n nginx -t

echo "=== [2/3] 啟用 + 重新載入 ==="
sudo -n systemctl enable --now nginx
sudo -n systemctl reload nginx
sleep 2
systemctl is-active nginx
systemctl is-enabled nginx

echo "=== [3/3] 驗證 ==="
for host in chinatech-cn.com www.chinatech-cn.com; do
  for p in / /materials /materials/stm32f103c8t6 /products /admin/login; do
    code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 40 -H "Host: ${host}" "http://127.0.0.1${p}")"
    printf '%-26s %-32s %s\n' "$host" "$p" "$code"
  done
done

echo "=== NGINX_RELOAD_DONE ==="
