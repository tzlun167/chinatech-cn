#!/usr/bin/env bash
# 套用 HTTPS 站台設定 + 自動續期
set -euo pipefail

echo "=== [1/3] 寫入含 HTTPS 的 nginx 設定 ==="
cat > /tmp/chinatech-cn.nginx <<'NGINX'
upstream chinatech_cn_app {
    server 127.0.0.1:3300;
    keepalive 32;
}

# ACME 挑戰：純 HTTP，供 certbot 續期使用
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name chinatech-cn.com www.chinatech-cn.com mail.chinatech-cn.com _;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
        allow all;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name chinatech-cn.com www.chinatech-cn.com mail.chinatech-cn.com;

    ssl_certificate     /etc/letsencrypt/live/chinatech-cn.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/chinatech-cn.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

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

echo "=== [2/3] 自動續期 ==="
sudo -n systemctl enable --now certbot.timer
systemctl is-enabled certbot.timer
systemctl is-active certbot.timer
# 續期後自動 reload nginx
if ! sudo -n test -f /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh; then
  sudo -n mkdir -p /etc/letsencrypt/renewal-hooks/deploy
  printf '#!/bin/sh\nsystemctl reload nginx\n' | sudo -n tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh >/dev/null
  sudo -n chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
  echo "已安裝續期後 reload hook"
fi
sudo -n certbot renew --dry-run 2>&1 | tail -5

echo "=== [3/3] 重新載入並驗證 ==="
sudo -n systemctl reload nginx
sleep 2
echo "--- HTTP 轉跳 ---"
curl -sS -o /dev/null -w 'http_code=%{http_code} redirect=%{redirect_url}\n' --max-time 40 "http://chinatech-cn.com/materials"
echo "--- HTTPS ---"
for p in / /materials /materials/stm32f103c8t6 /products /admin/login; do
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 40 "https://chinatech-cn.com${p}")"
  printf '%-32s %s\n' "$p" "$code"
done
echo "=== HTTPS_DONE ==="
