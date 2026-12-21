#!/usr/bin/env bash
# nginx 設定：chinatech-cn.com 為預設站台 + 移除舊 default site + 開 HTTPS
set -euo pipefail

echo "=== [1/3] 移除舊 default site（讓主站台接管 IP 直連） ==="
if [ -L /etc/nginx/sites-enabled/default ]; then
  sudo -n rm -f /etc/nginx/sites-enabled/default
  echo "已移除 default 連結"
else
  echo "default 連結不存在，略過"
fi

echo "=== [2/3] 更新主站台設定（default_server + 郵件主機指向同一站台） ==="
cat > /tmp/chinatech-cn.nginx <<'NGINX'
upstream chinatech_cn_app {
    server 127.0.0.1:3300;
    keepalive 32;
}

server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name chinatech-cn.com www.chinatech-cn.com mail.chinatech-cn.com _;

    # ACME 挑戰保留給 certbot
    location /.well-known/acme-challenge/ {
        root /var/www/html;
        allow all;
    }

    location / {
        proxy_pass http://chinatech_cn_app;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
        client_max_body_size 25M;
    }
}
NGINX
sudo -n cp -a /etc/nginx/sites-available/chinatech-cn "/etc/nginx/sites-available/chinatech-cn.bak-$(date +%Y%m%d-%H%M%S)"
sudo -n install -m 644 /tmp/chinatech-cn.nginx /etc/nginx/sites-available/chinatech-cn
sudo -n nginx -t

echo "=== [3/3] 重新載入並驗證 ==="
sudo -n systemctl reload nginx
sleep 2
for p in / /materials /materials/stm32f103c8t6 /products /admin/login; do
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 40 "http://127.0.0.1${p}")"
  printf '%-32s %s\n' "$p" "$code"
done
echo "=== NGINX_DEFAULT_DONE ==="
