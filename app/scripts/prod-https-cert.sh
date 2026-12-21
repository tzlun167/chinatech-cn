#!/usr/bin/env bash
# 安裝 certbot 並申請 Let's Encrypt 憑證
set -euo pipefail

DOMAINS="chinatech-cn.com,www.chinatech-cn.com"

echo "=== [1/3] 安裝 certbot ==="
export DEBIAN_FRONTEND=noninteractive
sudo -n apt-get install -y -qq certbot python3-certbot-nginx 2>&1 | tail -3
certbot --version

echo "=== [2/3] 申請憑證（webroot，nginx 模式） ==="
sudo -n mkdir -p /var/www/html/.well-known/acme-challenge
sudo -n certbot certonly --webroot \
  -w /var/www/html \
  --cert-name chinatech-cn.com \
  --domains "$DOMAINS" \
  --agree-tos \
  --non-interactive \
  --register-unsafely-without-email \
  --keep-until-expiring 2>&1 | tail -15

echo "=== [3/3] 驗證 ==="
sudo -n ls -la /etc/letsencrypt/live/chinatech-cn.com/
sudo -n openssl x509 -in /etc/letsencrypt/live/chinatech-cn.com/fullchain.pem -noout -dates
echo "=== CERTBOT_DONE ==="
