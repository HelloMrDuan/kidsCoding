#!/usr/bin/env bash
# status.sh — 宿主当前状态（SYS-125）。
# 只写进仓库、不在 CI 跑；在 back-instabox 上由部署方以 bash 执行。
# 打印：容器镜像身份（Image ID + RepoDigest，不再用 Config.Image 标签
# 后缀解析 SHA——标签漂移会误判）、live /version.json 的 repoSha（即
# hostSha 的可信来源）、公网 web /api/health 的 sha、兼容结论（只做文本
# 比对；先后顺序须走 drift-check workflow 的 scripts/check-host-compat.mjs，
# 本脚本不伪装成能判定先后）。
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

sanitize_digest() { # $1 -> digest 或 unknown（去掉 docker 模板的空值标记）
  case "${1:-}" in ""|"<no value>"|"<nil>") echo "unknown" ;; *) printf '%s' "$1" ;; esac
}

echo "== 容器 =="
IMAGE_REF="unknown"
IMAGE_ID="unknown"
REPO_DIGEST="unknown"
if docker inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
  docker inspect -f 'image={{.Config.Image}} status={{.State.Status}} started={{.State.StartedAt}}' "$CONTAINER_NAME"
  IMAGE_REF="$(docker inspect -f '{{.Config.Image}}' "$CONTAINER_NAME" 2>/dev/null || echo unknown)"
  IMAGE_ID="$(sanitize_digest "$(docker inspect -f '{{.Image}}' "$CONTAINER_NAME" 2>/dev/null || echo unknown)")"
  if [ "$IMAGE_REF" != "unknown" ]; then
    REPO_DIGEST="$(sanitize_digest "$(docker inspect -f '{{index .RepoDigests 0}}' "$IMAGE_REF" 2>/dev/null || echo unknown)")"
  fi
  echo "imageId（容器镜像 ID）：$IMAGE_ID"
  echo "imageDigest（RepoDigest）：$REPO_DIGEST"
else
  echo "容器 $CONTAINER_NAME 不存在"
  ok=0
fi

echo "== 本机宿主 /version.json =="
HOST_SHA="unknown"
if HOST_VERSION="$(curl -fsS -m 10 "http://127.0.0.1:$HOST_PORT/version.json" 2>/dev/null)"; then
  printf '%s\n' "$HOST_VERSION"
  HOST_SHA="$(printf '%s' "$HOST_VERSION" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).repoSha||'unknown')}catch{console.log('unknown')}})" 2>/dev/null || echo unknown)"
  case "$HOST_SHA" in ""|"undefined") HOST_SHA="unknown" ;; esac
  echo "hostSha（live /version.json repoSha，digest 口径；不再解析镜像 tag）：$HOST_SHA"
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
