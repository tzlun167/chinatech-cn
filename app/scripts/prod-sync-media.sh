#!/usr/bin/env bash
# 同步媒體檔案到正式主機（不刪除正式機多出的檔案）
set -euo pipefail

SRC_DIR="/home/dev/project/chinatech-cn/app/media"
DST_DIR="/home/ctech/chinatech-cn/app/media"

echo "=== [1/3] 確保目的目錄存在 ==="
ssh -o BatchMode=yes cts16 "mkdir -p '$DST_DIR'"

echo "=== [2/3] rsync 媒體（不加 --delete，避免誤刪） ==="
rsync -a "$SRC_DIR/" "cts16:$DST_DIR/"

echo "=== [3/3] 驗證 ==="
LOCAL_COUNT="$(find "$SRC_DIR" -type f | wc -l)"
REMOTE_COUNT="$(ssh -o BatchMode=yes cts16 "find '$DST_DIR' -type f | wc -l")"
echo "本地檔案數: $LOCAL_COUNT"
echo "正式機檔案數: $REMOTE_COUNT"
if [ "$LOCAL_COUNT" = "$REMOTE_COUNT" ]; then
  echo "MEDIA_SYNC_OK"
else
  echo "MEDIA_SYNC_MISMATCH"
  exit 1
fi
