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
#   HOST_PORT      宿主端口，默认 8602（快照用）
#   RESTORE_DRILL_PORT  设为端口号时，另做一次恢复演练：把备份拷到临时目录
#                       并起一次性静态服务验旧入口可访问，演练完立即停掉。
set -euo pipefail

GUI_DIST_DIR="${GUI_DIST_DIR:?须设置 GUI_DIST_DIR（live gui-dist 目录）}"
BACKUP_ROOT="${BACKUP_ROOT:?须设置 BACKUP_ROOT（备份根目录）}"
HOST_PORT="${HOST_PORT:-8602}"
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
  (cd "$DRILL_DIR" && python3 -m http.server "$RESTORE_DRILL_PORT" >/tmp/kc-gui-drill.log 2>&1 9>&- & echo $! > /tmp/kc-gui-drill.pid)
  sleep 2
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$RESTORE_DRILL_PORT/bridge-host.html" || true)"
  # 停演练服务：只杀核对得上的进程——pid 文件里的 pid，其命令行须是本次
  # 演练起的 http.server（带演练端口）；对不上就不杀（须人工处理），绝不
  # 按 pid 盲杀。
  DRILL_PID="$(cat /tmp/kc-gui-drill.pid 2>/dev/null || echo "")"
  if [ -n "$DRILL_PID" ] && [[ "$DRILL_PID" =~ ^[0-9]+$ ]] && kill -0 "$DRILL_PID" 2>/dev/null; then
    if ! command -v ps >/dev/null 2>&1; then
      # ps 不可用时无法核对命令行：该 pid 是本脚本数秒前刚起的演练进程，
      # 无复用窗口，照停；能核对时走下面的命令行比对。
      kill "$DRILL_PID" 2>/dev/null || true
    else
      DRILL_CMD="$(ps -o args= -p "$DRILL_PID" 2>/dev/null || true)"
      case "$DRILL_CMD" in
        *http.server*"$RESTORE_DRILL_PORT"*) kill "$DRILL_PID" 2>/dev/null || true ;;
        *) echo "警告：演练进程 pid $DRILL_PID 命令行与预期不符（$DRILL_CMD），未杀，须人工处理" >&2 ;;
      esac
    fi
  fi
  [ "$code" = "200" ] || fail "恢复演练：临时服务上 /bridge-host.html 未 200（HTTP $code）"
  echo "恢复演练通过：临时服务 /bridge-host.html 200"
fi
rm -rf "$DRILL_DIR"

# 6. 运行快照：当前 HOST_PORT 服务的监听进程（首次迁移回滚用）。
#    写进备份目录 host-service-snapshot.sh，供 rollback.sh 恢复旧静态服务。
#    本节是 best-effort：任何一步取不到都如实记 unknown，绝不编造；快照
#    写失败也不让备份失败（只警告）。
SNAPSHOT_FILE="$BACKUP_DIR/host-service-snapshot.sh"
{
  SNAPSHOT_PID="unknown" SNAPSHOT_PROBE="none" SNAPSHOT_KIND="unknown"
  SNAPSHOT_CMDLINE="unknown" SNAPSHOT_CWD="unknown"
  SNAPSHOT_ARGV=()
  SNAP_LINE=""
  if command -v ss >/dev/null 2>&1; then
    SNAPSHOT_PROBE="ss"
    SNAP_LINE="$(ss -ltnp 2>/dev/null | grep ":${HOST_PORT} " | head -1 || true)"
    SNAPSHOT_PID="$(printf '%s' "$SNAP_LINE" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2 || true)"
    [ -n "$SNAPSHOT_PID" ] || SNAPSHOT_PID="unknown"
  fi
  if [ "$SNAPSHOT_PID" = "unknown" ] && [ -z "$SNAP_LINE" ] && command -v fuser >/dev/null 2>&1; then
    SNAPSHOT_PROBE="fuser"
    SNAPSHOT_PID="$(fuser "$HOST_PORT/tcp" 2>/dev/null | tr -s ' ' '\n' | grep -E '^[0-9]+$' | head -1 || true)"
    [ -n "$SNAPSHOT_PID" ] || SNAPSHOT_PID="unknown"
  fi
  if [ "$SNAPSHOT_PID" = "unknown" ] && [ -z "$SNAP_LINE" ]; then
    # 注意：curl -w 在连接失败时本身就打印 000（退出码非零），不能再
    # || echo 000——否则会拼成 000000，误判有监听。只用 || true 兜底。
    SNAP_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:${HOST_PORT}/" 2>/dev/null || true)"
    [ -z "$SNAP_CODE" ] && SNAP_CODE="000"
    if [ "$SNAP_CODE" != "000" ]; then SNAPSHOT_PROBE="curl"; fi
  fi
  if [ "$SNAPSHOT_PID" != "unknown" ]; then
    SNAPSHOT_CMDLINE="$(ps -o args= -p "$SNAPSHOT_PID" 2>/dev/null || true)"
    [ -n "$SNAPSHOT_CMDLINE" ] || SNAPSHOT_CMDLINE="unknown"
    SNAPSHOT_CWD="$(readlink "/proc/$SNAPSHOT_PID/cwd" 2>/dev/null || echo unknown)"
    [ -n "$SNAPSHOT_CWD" ] || SNAPSHOT_CWD="unknown"
    case "$SNAPSHOT_CMDLINE" in
      *docker-proxy*) SNAPSHOT_KIND="docker" ;;
      *cors-server*|*http.server*|*http_server*) SNAPSHOT_KIND="static" ;;
      *) SNAPSHOT_KIND="unknown" ;;
    esac
    if [ -r "/proc/$SNAPSHOT_PID/cmdline" ]; then
      while IFS= read -r -d '' SNAP_ARG; do SNAPSHOT_ARGV+=("$SNAP_ARG"); done < "/proc/$SNAPSHOT_PID/cmdline" || true
    fi
  fi
  {
    echo "# host-service-snapshot — backup.sh 写入；rollback.sh 用它恢复旧静态服务。"
    echo "# 字段取不到时记 unknown，绝不编造。"
    printf 'SNAPSHOT_TIME=%q\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    printf 'SNAPSHOT_PORT=%q\n' "$HOST_PORT"
    printf 'SNAPSHOT_PROBE=%q\n' "$SNAPSHOT_PROBE"
    printf 'SNAPSHOT_PID=%q\n' "$SNAPSHOT_PID"
    printf 'SNAPSHOT_KIND=%q\n' "$SNAPSHOT_KIND"
    printf 'SNAPSHOT_CMDLINE=%q\n' "$SNAPSHOT_CMDLINE"
    printf 'SNAPSHOT_CWD=%q\n' "$SNAPSHOT_CWD"
    declare -p SNAPSHOT_ARGV
  } > "$SNAPSHOT_FILE" || echo "警告：运行快照写失败（$SNAPSHOT_FILE），回滚时无静态服务快照可用" >&2
  echo "运行快照已写：$SNAPSHOT_FILE（port=$HOST_PORT probe=$SNAPSHOT_PROBE pid=$SNAPSHOT_PID kind=$SNAPSHOT_KIND）"
} || echo "警告：运行快照探查异常，回滚时无静态服务快照可用" >&2

echo "BACKUP-OK: $BACKUP_DIR"
