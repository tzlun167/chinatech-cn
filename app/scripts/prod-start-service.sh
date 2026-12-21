#!/usr/bin/env bash
# 修正 systemd user unit 擁有者並啟動（需帶 XDG_RUNTIME_DIR）
set -euo pipefail

export XDG_RUNTIME_DIR="/run/user/$(id -u)"
export DBUS_SESSION_BUS_ADDRESS="unix:path=${XDG_RUNTIME_DIR}/bus"

UNIT_DIR="/home/ctech/.config/systemd/user"
UNIT_FILE="${UNIT_DIR}/cts-web.service"

echo "=== [1/3] 修正 unit 擁有者 ==="
sudo -n mkdir -p "$UNIT_DIR"
sudo -n chown -R ctech:ctech /home/ctech/.config/systemd
sudo -n chmod 755 "$UNIT_DIR"
sudo -n chmod 644 "$UNIT_FILE"
ls -la "$UNIT_FILE"

echo "=== [2/3] daemon-reload + enable ==="
systemctl --user daemon-reload
systemctl --user enable cts-web.service
systemctl --user restart cts-web.service
sleep 10
systemctl --user is-active cts-web.service
systemctl --user is-enabled cts-web.service

echo "=== [3/3] 連接測試 ==="
for i in 1 2 3 4 5 6 7 8; do
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 http://127.0.0.1:3300/ || true)"
  echo "attempt $i: HTTP $code"
  [ "$code" = "200" ] && break
  sleep 5
done

echo "=== 狀態 ==="
systemctl --user status cts-web.service --no-pager -n 20 || true
echo "=== START_DONE ==="
