#!/usr/bin/env bash
# status.sh — 宿主当前状态（SYS-125）。
# 只写进仓库、不在 CI 跑；在 back-instabox 上由部署方以 bash 执行。
# 打印：容器镜像 SHA、/version.json、公网 web /api/health 的 sha、
# 兼容结论（只做文本比对；先后顺序须走 drift-check workflow 的
# scripts/check-host-compat.mjs，本脚本不伪装成能判定先后）。
# 宿主不健康（容器不存在/未运行//version.json 取不到）时非零退出。
#
# 用法：bash status.sh
# 环境变量：CONTAINER_NAME（默认 scratch-host）、HOST_PORT（默认 8602）、
#   WEB_HEALTH_URL（默认公网 web /api/health）。
set -uo pipefail

CONTAINER_NAME="${CONTAINER_NAME:-scratch-host}"
HOST_PORT="${HOST_PORT:-8602}"
WEB_HEALTH_URL="${WEB_HEALTH_URL:-https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/api/health}"
ok=1

echo "== 容器 =="
if docker inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
  docker inspect -f 'image={{.Config.Image}} status={{.State.Status}} started={{.State.StartedAt}}' "$CONTAINER_NAME"
  HOST_SHA="$(docker inspect -f '{{.Config.Image}}' "$CONTAINER_NAME" | grep -o '[0-9a-f]\{40\}$' || echo unknown)"
  echo "hostSha（容器镜像）：$HOST_SHA"
else
  echo "容器 $CONTAINER_NAME 不存在"
  HOST_SHA="unknown"
  ok=0
fi

echo "== 本机宿主 /version.json =="
if HOST_VERSION="$(curl -fsS -m 10 "http://127.0.0.1:$HOST_PORT/version.json" 2>/dev/null)"; then
  printf '%s\n' "$HOST_VERSION"
else
  echo "取不到 http://127.0.0.1:$HOST_PORT/version.json"
  ok=0
fi

echo "== 公网 web /api/health =="
if WEB_HEALTH="$(curl -fsS -m 10 "$WEB_HEALTH_URL" 2>/dev/null)"; then
  printf '%s\n' "$WEB_HEALTH"
  WEB_SHA="$(printf '%s' "$WEB_HEALTH" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).sha||'unknown')}catch{console.log('unknown')}})" 2>/dev/null || echo unknown)"
else
  echo "取不到 $WEB_HEALTH_URL（公网网关可能限流，见部署记录）"
  WEB_SHA="unknown"
fi

echo "== 兼容结论 =="
if [ "$HOST_SHA" = "unknown" ] || [ "$WEB_SHA" = "unknown" ]; then
  echo "UNKNOWN：hostSha 或 webSha 未拿到（旧镜像尚无 sha 字段、或公网不可达），无法判定"
elif [ "$HOST_SHA" = "$WEB_SHA" ]; then
  echo "IN SYNC：hostSha == webSha（$HOST_SHA）"
else
  echo "DIVERGED：hostSha=$HOST_SHA，webSha=$WEB_SHA，两者不同"
  echo "先后顺序须跑 drift-check（node scripts/check-host-compat.mjs 或 workflow_dispatch），本脚本不判定"
fi

[ "$ok" = 1 ] || exit 1
