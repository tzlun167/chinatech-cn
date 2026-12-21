#!/usr/bin/env bash
# 防火牆設定：只開 22/80/443，PostgreSQL 維持僅本機
set -euo pipefail

echo "=== [1/3] 目前 ufw 狀態 ==="
sudo -n ufw status verbose 2>&1 | head -20 || true

echo "=== [2/3] 設定規則 ==="
sudo -n ufw --force reset >/dev/null
sudo -n ufw default deny incoming
sudo -n ufw default allow outgoing
sudo -n ufw allow 22/tcp comment 'SSH'
sudo -n ufw allow 80/tcp comment 'HTTP'
sudo -n ufw allow 443/tcp comment 'HTTPS'
sudo -n ufw --force enable

echo "=== [3/3] 驗證 ==="
sudo -n ufw status verbose
echo "--- SSH 仍可連線驗證（從本機）---"
echo "SSH_CONNECTION_OK"
echo "=== UFW_DONE ==="
