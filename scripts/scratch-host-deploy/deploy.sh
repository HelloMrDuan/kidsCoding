#!/usr/bin/env bash
# deploy.sh — 宿主镜像部署（SYS-125）。
# 只写进仓库、不在 CI 跑；在 back-instabox 上由部署方以 bash 执行。
# 流程：先备份（backup.sh，§3.1 校验不通过即停）→ docker pull 目标镜像
# （失败即停、保旧版）→ 停旧容器但先不删（改名 scratch-host-prev）→
# 起新容器（只读 bind-mount starter）→ 验 /health、/version.json repoSha、
# 契约冒烟 → 通过则删旧容器并写部署记录；任一失败则停新容器、重启旧容器、
# 写回滚记录。已是目标 SHA 时直接 no-op。
#
# 用法：bash deploy.sh <TARGET_SHA>
# 环境变量（须在激活时确认，见 apps/scratch-host/README.md）：
#   IMAGE             镜像名，默认 ghcr.io/hellomrduan/kidscoding-scratch-host
#   CONTAINER_NAME    默认 scratch-host
#   HOST_PORT         默认 8602
#   PARENT_ORIGIN     默认 https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech
#   STARTER_FILE      机器侧保留的 dance-show-starter.sb3（必需，须存在且非空）
#   GUI_DIST_DIR / BACKUP_ROOT   传给 backup.sh
#   DEPLOY_RECORDS_DIR  部署记录 JSON 目录，默认 $BACKUP_ROOT/deploy-records
#   WEB_HEALTH_URL    公网 web /api/health，默认 https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/api/health
set -euo pipefail

TARGET_SHA="${1:-}"
[[ "$TARGET_SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "用法：bash deploy.sh <40 位目标 SHA>" >&2; exit 2; }
command -v docker >/dev/null || { echo "DEPLOY-FAILED: 本机无 docker" >&2; exit 1; }
command -v curl >/dev/null || { echo "DEPLOY-FAILED: 本机无 curl" >&2; exit 1; }

IMAGE="${IMAGE:-ghcr.io/hellomrduan/kidscoding-scratch-host}"
CONTAINER_NAME="${CONTAINER_NAME:-scratch-host}"
PREV_NAME="${CONTAINER_NAME}-prev"
HOST_PORT="${HOST_PORT:-8602}"
PARENT_ORIGIN="${PARENT_ORIGIN:-https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech}"
STARTER_FILE="${STARTER_FILE:?须设置 STARTER_FILE（机器侧保留的 dance-show-starter.sb3）}"
BACKUP_ROOT="${BACKUP_ROOT:?须设置 BACKUP_ROOT}"
DEPLOY_RECORDS_DIR="${DEPLOY_RECORDS_DIR:-$BACKUP_ROOT/deploy-records}"
WEB_HEALTH_URL="${WEB_HEALTH_URL:-https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/api/health}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$DEPLOY_RECORDS_DIR"
NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

[ -f "$STARTER_FILE" ] || { echo "DEPLOY-FAILED: STARTER_FILE 不存在：$STARTER_FILE" >&2; exit 1; }
[ -s "$STARTER_FILE" ] || { echo "DEPLOY-FAILED: STARTER_FILE 大小为 0：$STARTER_FILE" >&2; exit 1; }

write_record() { # $1=kind $2=status $3=detail-json
  printf '{"time":"%s","kind":"%s","status":"%s","hostSha":"%s","prevSha":"%s","webSha":"%s","imageDigest":"%s","detail":%s}\n' \
    "$NOW" "$1" "$2" "$TARGET_SHA" "${PREV_SHA:-unknown}" "${WEB_SHA:-unknown}" "${IMAGE_DIGEST:-unknown}" "$3" \
    > "$DEPLOY_RECORDS_DIR/$1-$NOW-$TARGET_SHA.json"
  echo "记录已写：$DEPLOY_RECORDS_DIR/$1-$NOW-$TARGET_SHA.json"
}

# 公网 web /api/health 的 sha；取不到或无 sha 字段时记 unknown（旧镜像尚无
# sha 字段时不算部署失败，只如实记录）。
web_sha() {
  curl -fsS -m 10 "$WEB_HEALTH_URL" 2>/dev/null \
    | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).sha||'unknown')}catch{console.log('unknown')}})" \
    2>/dev/null || echo unknown
}

# 当前运行的宿主 SHA（容器不存在时为空）。
current_sha() {
  docker inspect -f '{{.Config.Image}}' "$CONTAINER_NAME" 2>/dev/null | grep -o '[0-9a-f]\{40\}$' || true
}
PREV_SHA="$(current_sha)"
if [ "$PREV_SHA" = "$TARGET_SHA" ]; then
  echo "NO-OP: 当前已是目标 SHA $TARGET_SHA，不做任何事"
  exit 0
fi

# 1. 先备份 live gui-dist（§3.1 校验不通过即停，不进入部署）。
echo "== 备份 live gui-dist =="
bash "$SCRIPT_DIR/backup.sh"

# 2. 拉目标镜像（失败即停、保旧版）。
echo "== 拉镜像 $IMAGE:$TARGET_SHA =="
docker pull "$IMAGE:$TARGET_SHA" || { echo "DEPLOY-FAILED: docker pull 失败，旧版未动" >&2; exit 1; }
IMAGE_DIGEST="$(docker inspect -f '{{index .RepoDigests 0}}' "$IMAGE:$TARGET_SHA" 2>/dev/null || echo unknown)"

# 3. 停旧容器但先不删（改名保留为回滚对象）。若 8602 被非 docker 进程
#    占用（旧静态服务），停下——须先按激活清单把旧静态服务停掉，不得强行顶掉。
if docker ps -a --format '{{.Names}}' | grep -qx "$PREV_NAME"; then
  echo "DEPLOY-FAILED: 已存在 $PREV_NAME（上次未完成的部署残留），先人工查清再重试" >&2
  exit 1
fi
if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
  echo "== 停旧容器（保留为 $PREV_NAME）=="
  docker stop "$CONTAINER_NAME" >/dev/null
  docker rename "$CONTAINER_NAME" "$PREV_NAME"
elif curl -fsS -m 5 "http://127.0.0.1:$HOST_PORT/health" >/dev/null 2>&1; then
  echo "DEPLOY-FAILED: $HOST_PORT 已被非 docker 的宿主进程占用（旧静态服务），先按激活清单停掉它" >&2
  exit 1
fi

rollback_to_prev() { # $1=原因
  echo "DEPLOY-FAILED: $1" >&2
  echo "== 回滚：停新容器、重启旧容器 =="
  docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
  docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true
  if docker ps -a --format '{{.Names}}' | grep -qx "$PREV_NAME"; then
    docker start "$PREV_NAME" >/dev/null
    docker rename "$PREV_NAME" "$CONTAINER_NAME"
    echo "旧容器已恢复为 $CONTAINER_NAME"
  else
    echo "无旧容器可恢复（部署前即无容器）：宿主当前未运行，须人工处理" >&2
  fi
  WEB_SHA="$(web_sha)"
  write_record rollback failed "{\"reason\":$(printf '%s' "$1" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.stringify(d)))")}"
  exit 1
}

# 4. 起新容器：只读 bind-mount starter，生产环境变量。
echo "== 起新容器 $CONTAINER_NAME（$TARGET_SHA）=="
docker run -d --name "$CONTAINER_NAME" --restart unless-stopped \
  -p "$HOST_PORT:8602" \
  -v "$STARTER_FILE:/app/site/dance-show-starter.sb3:ro" \
  -e SCRATCH_HOST_MODE=prod \
  -e SCRATCH_PARENT_ORIGIN="$PARENT_ORIGIN" \
  -e SCRATCH_PORT=8602 \
  -e SCRATCH_BIND=0.0.0.0 \
  "$IMAGE:$TARGET_SHA" >/dev/null

# 5. 健康与契约冒烟（任一失败即回滚）。
echo "== 验新容器 =="
code=""
for _ in $(seq 1 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/health" || true)"
  [ "$code" = "200" ] && break
  sleep 2
done
[ "$code" = "200" ] || rollback_to_prev "/health 未 200（HTTP $code）"
HOST_VERSION="$(curl -fsS -m 10 "http://127.0.0.1:$HOST_PORT/version.json" || true)"
[ -n "$HOST_VERSION" ] || rollback_to_prev "/version.json 取不到"
HOST_SHA="$(printf '%s' "$HOST_VERSION" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).repoSha))")"
[ "$HOST_SHA" = "$TARGET_SHA" ] || rollback_to_prev "/version.json repoSha=$HOST_SHA，与目标 $TARGET_SHA 不符"
STARTER_PRESENT="$(printf '%s' "$HOST_VERSION" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).starterPresent))")"
[ "$STARTER_PRESENT" = "true" ] || rollback_to_prev "/version.json starterPresent 非 true（starter 未挂载）"
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/bridge-host.html")" = "200" ] \
  || rollback_to_prev "/bridge-host.html 未 200"
curl -s -D - -o /dev/null "http://127.0.0.1:$HOST_PORT/bridge-host.html" | grep -qi '^access-control-allow-origin: \*$' \
  || rollback_to_prev "/bridge-host.html 缺 CORS *"
curl -s "http://127.0.0.1:$HOST_PORT/config.js" | grep -q "$PARENT_ORIGIN" \
  || rollback_to_prev "/config.js 父 origin 不对"
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/dance-show-starter.sb3")" = "200" ] \
  || rollback_to_prev "/dance-show-starter.sb3 未 200（starter 未挂载或文件不对）"

# 6. 通过：删旧容器，写部署记录。
echo "== 冒烟通过，删旧容器并写部署记录 =="
docker rm "$PREV_NAME" >/dev/null 2>&1 || true
WEB_SHA="$(web_sha)"
write_record deploy ok '{"health":200,"starterPresent":true,"contractSmoke":"pass"}'
echo "DEPLOYED: host $TARGET_SHA（digest ${IMAGE_DIGEST}），webSha=${WEB_SHA}"
