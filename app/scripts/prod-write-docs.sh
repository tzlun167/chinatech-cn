#!/usr/bin/env bash
# 正式站台文件：部署紀錄、維運指令、還原方式
set -euo pipefail

DOC_DIR="/home/ctech/chinatech-cn/docs"
sudo -n mkdir -p "$DOC_DIR"
sudo -n chown ctech:ctech "$DOC_DIR"

cat > "$DOC_DIR/正式站台部署紀錄-20261130.md" <<'DOC'
# chinatech-cn 正式站台部署紀錄

## 主機

| 項目 | 值 |
|---|---|
| 主機名 | mail.chinatech-cn.com |
| 內網 IP | 192.168.1.16 |
| 對外 IP | 202.39.243.213 |
| OS | Ubuntu 24.04.5 LTS (Noble Numbat) |
| 核心 | Linux 6.8.0-151-generic x86_64 |
| CPU / RAM | 8 核 / 3.8GB RAM + 3.8GB swap |
| 磁碟 | 30G（部署後約用 8.6G，剩 20G） |
| SSH | `ssh cts16`（帳號 ctech，專用金鑰 ~/.ssh/id_ed25519_cts16） |
| sudo | NOPASSWD: ALL（/etc/sudoers.d/ctech-nopasswd） |

## 架構

```
外網 :80/:443 → nginx (default_server)
                      └─ proxy_pass → 127.0.0.1:3300  (Next.js 16 + Payload 3)
                                        └─ PostgreSQL 16 (127.0.0.1:5432)
```

- 應用目錄：`/home/ctech/chinatech-cn/app`
- 環境變數：`/home/ctech/chinatech-cn/app/.env`（mode 600）
- 資料庫：`chinatech_cn`，角色 `chinatech`（非 superuser）
- 媒體檔：`/home/ctech/chinatech-cn/app/media`（約 72MB / 950 檔）

## 服務

| 服務 | 類型 | 狀態 |
|---|---|---|
| cts-web.service | systemd **user**（Linger=yes） | enabled + active |
| nginx | systemd system | enabled + active |
| postgresql | systemd system | enabled + active |
| fail2ban | systemd system（sshd jail） | enabled + active |
| certbot.timer | systemd system（自動續期） | enabled + active |
| ufw | 防火牆 | active（僅開 22/80/443） |

## TLS

- 憑證：`/etc/letsencrypt/live/chinatech-cn.com/`（Let's Encrypt，webroot 驗證）
- 網域：`chinatech-cn.com`、`www.chinatech-cn.com`、`mail.chinatech-cn.com`
- 到期：2027-02-28；續期後自動 reload nginx（`/etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh`）

## 常用維運指令

```bash
# 服務
export XDG_RUNTIME_DIR=/run/user/1000
systemctl --user status cts-web.service
systemctl --user restart cts-web.service
journalctl --user -u cts-web.service -n 100 --no-pager

# nginx
sudo -n nginx -t && sudo -n systemctl reload nginx

# 資料庫
sudo -n -u postgres psql -d chinatech_cn
sudo -n -u postgres psql -d chinatech_cn -c "VACUUM ANALYZE;"

# 憑證
sudo -n certbot renew --dry-run
```

## 部署腳本（本機 repo 的 app/scripts/）

| 腳本 | 用途 |
|---|---|
| prod-base-setup.sh | 安裝 Node 24 / PostgreSQL 16 / nginx / fail2ban |
| prod-db-setup.sh | 建立資料庫與專用角色 |
| prod-export-db.sh | 匯出開發機資料為 SQL dump |
| prod-restore-db.sh | 還原 dump 到正式機 |
| prod-sync-code.sh | rsync 程式碼到正式機（排除 media） |
| prod-sync-media.sh | rsync 媒體檔案到正式機（不含 --delete） |
| prod-write-env.sh | 產生正式機 .env |
| prod-build.sh | npm ci + generate + next build |
| prod-service-setup.sh | nginx + systemd unit + 啟動 |
| prod-start-service.sh | 啟動 user service（需 XDG_RUNTIME_DIR） |
| prod-fix-db-permissions.sh | 修正還原後的資料表 owner／權限 |
| prod-nginx-default.sh | 主站台設為 default_server |
| prod-https-cert.sh | 申請 Let's Encrypt 憑證 |
| prod-https-apply.sh | 套用 HTTPS 設定 + 自動續期 |
| prod-firewall.sh | ufw 規則（22/80/443） |
| prod-final-verify.sh | 最終驗收 |

## 更新流程（開發機 → 正式機）

```bash
cd /home/dev/project/chinatech-cn/app

# 1. 修正型別錯誤後，先在開發機驗證
npx tsc --noEmit

# 2. 匯出資料 + 同步程式碼
bash scripts/prod-export-db.sh
rsync -a --delete --exclude '.env' --exclude 'node_modules' --exclude '.next' \
  --exclude '.git' --exclude 'media' ./ cts16:/tmp/cts-app-src/
scp /tmp/chinatech_cn_dump.sql cts16:/tmp/chinatech_cn_dump.sql

# 3. 正式機執行
ssh cts16 'sudo -n bash /tmp/prod-sync-code.sh'
bash scripts/prod-sync-media.sh
ssh cts16 'sudo -n bash /tmp/prod-restore-db.sh'
ssh cts16 'sudo -n bash /tmp/prod-fix-db-permissions.sh'
ssh cts16 'sudo -n bash /tmp/prod-build.sh'
ssh cts16 'bash /tmp/prod-start-service.sh'
```

## 還原方式

```bash
# 1. 停止應用
ssh cts16 'export XDG_RUNTIME_DIR=/run/user/1000; systemctl --user stop cts-web.service'

# 2. 還原資料庫（dump 含 --clean --if-exists，可重複執行）
ssh cts16 'sudo -n bash /tmp/prod-restore-db.sh'
ssh cts16 'sudo -n bash /tmp/prod-fix-db-permissions.sh'

# 3. 重新啟動
ssh cts16 'bash /tmp/prod-start-service.sh'
```

## ⚠️ 重要陷阱：rsync --delete 會刪掉媒體

`prod-sync-code.sh` 的 rsync 使用 `--delete`，但來源端 `/tmp/cts-app-src` **不含 media 檔案**。
若未排除 media，會把正式機的 `app/media/` 整個刪光，導致資料庫有記錄但圖片 404、
服務日誌出現 `File ... is missing on the disk`。

**現況已修正**：`prod-sync-code.sh` 已加 `--exclude 'media' --exclude 'media/**'`，
媒體改由獨立的 `prod-sync-media.sh` 同步（不帶 `--delete`）。

驗證方式：
```bash
# 兩邊檔案數應相同
find /home/ctech/chinatech-cn/app/media -type f | wc -l   # 正式機
find /home/dev/project/chinatech-cn/app/media -type f | wc -l  # 開發機
```

## 注意事項

- 應用服務是 **systemd user service**，操作時需 `export XDG_RUNTIME_DIR=/run/user/1000`
- `.env` 含敏感資訊，權限 600、owner ctech
- 資料庫密碼存於 `/tmp/ctech-db-password`（600）；Payload secret 存於 `/tmp/ctech-payload-secret`
- `postgres` 僅 listen 127.0.0.1，ufw 亦未開 5432
- Umami 追蹤在正式站尚未接入公開位址，`NEXT_PUBLIC_UMAMI_SCRIPT_URL` 目前留空
DOC

echo "=== 已寫入 ==="
ls -la "$DOC_DIR"
echo "=== DOC_DONE ==="
