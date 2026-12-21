#!/usr/bin/env bash
# chinatech-cn 正式站台：nginx 站台設定 + systemd user service + 啟動
set -euo pipefail

APP_DIR="/home/ctech/chinatech-cn/app"
NGINX_SITE="/etc/nginx/sites-available/chinatech-cn"
NGINX_LINK="/etc/nginx/sites-enabled/chinatech-cn"
UNIT_DIR="/home/ctech/.config/systemd/user"
UNIT_FILE="${UNIT_DIR}/cts-web.service"
PORT=3300

echo "=== [1/5] nginx 站台設定 ==="
sudo -n cp -a "$NGINX_SITE" "${NGINX_SITE}.bak-$(date +%Y%m%d-%H%M%S)" 2>/dev/null || true
cat > /tmp/chinatech-cn.nginx <<'NGINX'
upstream chinatech_cn_app {
    server 127.0.0.1:3300;
    keepalive 32;
}

server {
    listen 80;
    listen [::]:80;
    server_name chinatech-cn.com www.chinatech-cn.com;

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

server {
    listen 80;
    listen [::]:80;
    server_name mail.chinatech-cn.com;

    location / {
        proxy_pass http://127.0.0.1:3300;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX
sudo -n install -m 644 /tmp/chinatech-cn.nginx "$NGINX_SITE"
sudo -n ln -sfn "$NGINX_SITE" "$NGINX_LINK"
sudo -n mkdir -p /var/www/html
sudo -n nginx -t

echo "=== [2/5] systemd user service ==="
mkdir -p "$UNIT_DIR"
cat > /tmp/cts-web.service <<'UNIT'
[Unit]
Description=chinatech-cn 正式官網（Payload CMS + Next.js）
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/home/ctech/chinatech-cn/app
Environment="PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
Environment="NODE_ENV=production"
Environment="PORT=3300"
Environment="HOSTNAME=127.0.0.1"
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5
KillMode=mixed
KillSignal=SIGTERM
TimeoutStopSec=30
StandardOutput=journal
StandardError=journal
SyslogIdentifier=cts-web

[Install]
WantedBy=default.target
UNIT
install -m 644 /tmp/cts-web.service "$UNIT_FILE"

echo "=== [3/5] 開啟 user lingering（確保登出後服務仍在） ==="
sudo -n loginctl enable-linger ctech

echo "=== [4/5] 啟動應用服務 ==="
systemctl --user daemon-reload
systemctl --user enable cts-web.service
systemctl --user restart cts-web.service
sleep 8
systemctl --user is-active cts-web.service
systemctl --user is-enabled cts-web.service

echo "=== [5/5] 啟動 nginx ==="
sudo -n systemctl enable --now nginx
sudo -n systemctl reload nginx
systemctl is-active nginx

echo "=== 狀態 ==="
systemctl --user status cts-web.service --no-pager -n 15 || true
ss -ltnp 2>/dev/null | grep -E ':(3300|80)\b' || true
echo "=== SERVICE_SETUP_DONE ==="
