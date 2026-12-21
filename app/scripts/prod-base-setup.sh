#!/usr/bin/env bash
# chinatech-cn 正式主機基礎套件安裝（192.168.1.16 / Ubuntu 24.04）
# 幂等：可重複執行
set -euo pipefail

echo "=== [1/5] apt update ==="
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq

echo "=== [2/5] 安裝基礎套件 ==="
apt-get install -y -qq --no-install-recommends \
  ca-certificates curl gnupg git rsync unzip \
  nginx postgresql postgresql-contrib \
  ufw fail2ban logrotate \
  libpq-dev build-essential python3

echo "=== [3/5] Node.js 24 LTS ==="
if ! command -v node >/dev/null 2>&1 || [ "$(node --version | tr -d 'v' | cut -d. -f1)" -lt 24 ]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y -qq nodejs
fi
node --version
npm --version

echo "=== [4/5] PostgreSQL 啟用 ==="
systemctl enable --now postgresql
sleep 3
systemctl is-active postgresql
psql --version

echo "=== [5/5] nginx + fail2ban 啟用 ==="
systemctl enable --now nginx
systemctl enable --now fail2ban
sleep 2
systemctl is-active nginx
systemctl is-active fail2ban
fail2ban-client status 2>/dev/null | head -20 || true

echo "=== 版本摘要 ==="
nginx -v 2>&1
node --version
npm --version
psql --version
echo "=== BASE_SETUP_DONE ==="
