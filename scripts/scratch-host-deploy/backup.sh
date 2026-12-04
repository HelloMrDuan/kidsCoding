#!/usr/bin/env bash
# backup.sh — 宿主部署前备份（SYS-125）。
# 只写进仓库、不在 CI 跑；在 back-instabox 上由部署方以 bash 执行。
# 按人工部署材料 §3.1：备份 live gui-dist、sha256 清单对照、可用性校验，
# 任一不通过即停（不进入部署步骤）。
#
# 用法：bash backup.sh [备份目录]
#   默认备份目录：$BACKUP_ROOT/gui-dist-backup-$(date +%Y%m%d-%H%M%S)
# 环境变量（须在激活时确认，见 apps/scratch-host/README.md）：
#   GUI_DIST_DIR   live 的 gui-dist 目录（必需）
#   BACKUP_ROOT    备份根目录（必需，未给备份目录参数时用）
#   RESTORE_DRILL_PORT  设为端口号时，另做一次恢复演练：把备份拷到临时目录
#                       并起一次性静态服务验旧入口可访问，演练完立即停掉。
set -euo pipefail

GUI_DIST_DIR="${GUI_DIST_DIR:?须设置 GUI_DIST_DIR（live gui-dist 目录）}"
BACKUP_ROOT="${BACKUP_ROOT:?须设置 BACKUP_ROOT（备份根目录）}"
BACKUP_DIR="${1:-$BACKUP_ROOT/gui-dist-backup-$(date +%Y%m%d-%H%M%S)}"

[ -d "$GUI_DIST_DIR" ] || { echo "BACKUP-FAILED: GUI_DIST_DIR 不存在：$GUI_DIST_DIR" >&2; exit 1; }
[ -e "$BACKUP_DIR" ] && { echo "BACKUP-FAILED: 备份目录已存在：$BACKUP_DIR" >&2; exit 1; }

echo "备份 $GUI_DIST_DIR -> $BACKUP_DIR"
mkdir -p "$(dirname "$BACKUP_DIR")"
cp -a "$GUI_DIST_DIR" "$BACKUP_DIR"

fail() { echo "BACKUP-FAILED: $1" >&2; exit 1; }

# 1. 清单核对：备份与 live 文件集合一致。
(cd "$GUI_DIST_DIR" && find . -type f | sort > /tmp/kc-gui-live-files.txt)
(cd "$BACKUP_DIR" && find . -type f | sort > /tmp/kc-gui-backup-files.txt)
diff /tmp/kc-gui-live-files.txt /tmp/kc-gui-backup-files.txt >/dev/null \
  || fail "备份文件清单与 live 不一致（见 /tmp/kc-gui-live-files.txt 与 /tmp/kc-gui-backup-files.txt 的 diff）"

# 2. 关键文件可读性：入口可读、starter 存在且非空。
[ -f "$BACKUP_DIR/bridge-host.html" ] || fail "备份缺 bridge-host.html"
head -c 200 "$BACKUP_DIR/bridge-host.html" >/dev/null || fail "备份 bridge-host.html 读不出"
if [ -f "$BACKUP_DIR/bridge.js" ]; then
  head -c 200 "$BACKUP_DIR/bridge.js" >/dev/null || fail "备份 bridge.js 读不出"
fi
[ -f "$BACKUP_DIR/dance-show-starter.sb3" ] || fail "备份缺 dance-show-starter.sb3（机器侧保留文件，绝不能丢）"
[ -s "$BACKUP_DIR/dance-show-starter.sb3" ] || fail "备份 dance-show-starter.sb3 大小为 0"

# 3. 完整性校验：sha256 清单逐项对照。
(cd "$GUI_DIST_DIR" && find . -type f -exec sha256sum {} + | sort > /tmp/kc-gui-live-manifest.txt)
(cd "$BACKUP_DIR" && find . -type f -exec sha256sum {} + | sort > /tmp/kc-gui-backup-manifest.txt)
diff /tmp/kc-gui-live-manifest.txt /tmp/kc-gui-backup-manifest.txt >/dev/null \
  && echo BACKUP-MATCHES-LIVE || fail "sha256 清单与 live 不一致"

# 4. 入口可读性抽查：能读出旧入口引用的脚本名。
grep -o "bridge.js\|host.js\|scratch-gui" "$BACKUP_DIR/bridge-host.html" | sort -u

# 5. 恢复演练要点（不动 live 服务）：拷到临时目录核对结构；设了
#    RESTORE_DRILL_PORT 时再起一次性静态服务验旧入口可访问，完即停掉。
DRILL_DIR="/tmp/kc-gui-restore-drill"
rm -rf "$DRILL_DIR"
cp -a "$BACKUP_DIR" "$DRILL_DIR"
(cd "$DRILL_DIR" && find . -type f | sort > /tmp/kc-gui-drill-files.txt)
diff /tmp/kc-gui-backup-files.txt /tmp/kc-gui-drill-files.txt >/dev/null \
  || fail "恢复演练：临时目录结构与备份不一致"
if [ -n "${RESTORE_DRILL_PORT:-}" ]; then
  (cd "$DRILL_DIR" && python3 -m http.server "$RESTORE_DRILL_PORT" >/tmp/kc-gui-drill.log 2>&1 & echo $! > /tmp/kc-gui-drill.pid)
  sleep 2
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$RESTORE_DRILL_PORT/bridge-host.html" || true)"
  kill "$(cat /tmp/kc-gui-drill.pid)" 2>/dev/null || true
  [ "$code" = "200" ] || fail "恢复演练：临时服务上 /bridge-host.html 未 200（HTTP $code）"
  echo "恢复演练通过：临时服务 /bridge-host.html 200"
fi
rm -rf "$DRILL_DIR"

echo "BACKUP-OK: $BACKUP_DIR"
