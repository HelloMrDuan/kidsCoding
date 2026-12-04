#!/usr/bin/env bash
# rollback.sh — 宿主回滚（SYS-125）。
# 只写进仓库、不在 CI 跑；在 back-instabox 上由部署方以 bash 执行。
# 按人工部署材料第 10 节思路：按备份恢复 gui-dist，并重启旧版容器。
# 容器时代的回滚分两路（以实际存在者为准，如实报告）：
#   1. 若存在 scratch-host-prev 容器（deploy.sh 失败时保留的旧容器）：
#      停当前容器、起旧容器、改回原名；
#   2. gui-dist 文件一律按给定备份恢复（给部署记录留档；容器本身不读
#      gui-dist，恢复文件是为了旧静态服务路径仍可用、备份链完整）。
#   若既无旧容器、又无部署记录可查的上版镜像 tag，只恢复文件并明确报
#   “容器须人工按部署记录的上版镜像重起”，不编造一个旧版。
#
# 用法：bash rollback.sh [备份目录]
#   默认用 $BACKUP_ROOT 下最新的 gui-dist-backup-* 目录。
# 环境变量：CONTAINER_NAME（默认 scratch-host）、BACKUP_ROOT（必需）、
#   GUI_DIST_DIR（必需）、DEPLOY_RECORDS_DIR（默认 $BACKUP_ROOT/deploy-records）。
set -euo pipefail

CONTAINER_NAME="${CONTAINER_NAME:-scratch-host}"
PREV_NAME="${CONTAINER_NAME}-prev"
BACKUP_ROOT="${BACKUP_ROOT:?须设置 BACKUP_ROOT}"
GUI_DIST_DIR="${GUI_DIST_DIR:?须设置 GUI_DIST_DIR}"
DEPLOY_RECORDS_DIR="${DEPLOY_RECORDS_DIR:-$BACKUP_ROOT/deploy-records}"
BACKUP_DIR="${1:-$(ls -d "$BACKUP_ROOT"/gui-dist-backup-* 2>/dev/null | sort | tail -1)}"

[ -n "$BACKUP_DIR" ] && [ -d "$BACKUP_DIR" ] || { echo "ROLLBACK-FAILED: 找不到可用备份（$BACKUP_DIR）" >&2; exit 1; }
echo "回滚备份：$BACKUP_DIR"
# 备份自检：入口可读、starter 存在且非空（与 backup.sh §3.1 同标准）。
[ -f "$BACKUP_DIR/bridge-host.html" ] || { echo "ROLLBACK-FAILED: 备份缺 bridge-host.html" >&2; exit 1; }
head -c 200 "$BACKUP_DIR/bridge-host.html" >/dev/null || { echo "ROLLBACK-FAILED: 备份 bridge-host.html 读不出" >&2; exit 1; }
[ -s "$BACKUP_DIR/dance-show-starter.sb3" ] || { echo "ROLLBACK-FAILED: 备份缺 dance-show-starter.sb3 或大小为 0" >&2; exit 1; }

# 恢复 gui-dist：先把 live 移到带时间戳的残留目录（不直接删），再拷回备份。
STASH="$GUI_DIST_DIR-broken-$(date +%Y%m%d-%H%M%S)"
if [ -d "$GUI_DIST_DIR" ]; then
  mv "$GUI_DIST_DIR" "$STASH"
  echo "live gui-dist 已移到 $STASH（未删除）"
fi
cp -a "$BACKUP_DIR" "$GUI_DIST_DIR"
echo "gui-dist 已从备份恢复"

# 重启旧版容器。
if docker ps -a --format '{{.Names}}' | grep -qx "$PREV_NAME"; then
  docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
  docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true
  docker start "$PREV_NAME" >/dev/null
  docker rename "$PREV_NAME" "$CONTAINER_NAME"
  echo "ROLLBACK-OK: 旧容器已恢复为 $CONTAINER_NAME"
  docker inspect -f 'image={{.Config.Image}} status={{.State.Status}}' "$CONTAINER_NAME"
elif [ -f "$DEPLOY_RECORDS_DIR"/deploy-*.json ]; then
  LAST="$(ls -t "$DEPLOY_RECORDS_DIR"/deploy-*.json | head -1)"
  echo "ROLLBACK-PARTIAL: 无旧容器可直接重启；gui-dist 文件已恢复。"
  echo "上版部署记录：$LAST"
  grep -o '"prevSha":"[^"]*"' "$LAST" || true
  echo "请按该记录的上版 SHA 人工重起容器（见 apps/scratch-host/README.md 回滚一节）。"
  exit 2
else
  echo "ROLLBACK-PARTIAL: 无旧容器、无部署记录；gui-dist 文件已恢复，容器须人工处理。" >&2
  exit 2
fi
