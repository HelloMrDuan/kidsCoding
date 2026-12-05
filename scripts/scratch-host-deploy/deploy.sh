#!/usr/bin/env bash
# deploy.sh — 宿主镜像部署（SYS-125）。
# 只写进仓库、不在 CI 跑；在 back-instabox 上由部署方以 bash 执行。
# 流程：互斥锁 → 残留检查 → 占用检查（无运行容器时直接探 8602 监听本身，
# 旧静态服务在跑就干净 abort）→ docker pull 目标镜像 → NO-OP 四项检查
# （镜像 digest/id 一致、容器运行中、/health 200、/version.json repoSha
# 等于目标，四项同时满足才 no-op；digest/imageId 取不到时绝不凭 tag SHA
# 宣告 no-op）→ 备份（backup.sh，§3.1 校验不通过即停；同时写 8602 运行
# 快照；新快照为空时沿用更早备份的可用静态快照，不让空快照遮住好快照）
# → 停旧容器但先不删（改名 scratch-host-prev）→ 起新容器（只读
# bind-mount starter）→ 验 /health、/version.json repoSha、契约冒烟 →
# 通过则先写部署记录（旧容器仍在，可回滚）、再删旧容器；删旧容器失败只
# 警告不回滚（部署已验证且已记录，残留待人工清理）。切换点（旧容器停下
# 改名）之后任一失败都走 rollback_to_prev（停新容器、重启旧容器、健康
# 校验、写回滚记录；无旧容器时按可用静态快照恢复旧静态服务），绝不直接
# 退出。部署记录含上一成功镜像 digest（回滚重起用）。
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
# 退出码：0 成功 / no-op；1 部署失败（已回滚，或回滚前即无容器可恢复）；
#   2 用法/前置检查失败；3 部署失败且回滚本身未通过校验，须人工处理。
set -euo pipefail

TARGET_SHA="${1:-}"
[[ "$TARGET_SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "用法：bash deploy.sh <40 位目标 SHA>" >&2; exit 2; }
command -v docker >/dev/null || { echo "DEPLOY-FAILED: 本机无 docker" >&2; exit 1; }
command -v curl >/dev/null || { echo "DEPLOY-FAILED: 本机无 curl" >&2; exit 1; }
command -v flock >/dev/null || { echo "DEPLOY-FAILED: 本机无 flock（util-linux），无法加互斥锁" >&2; exit 1; }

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

# 互斥锁（与 rollback.sh 共用同一锁文件，部署与回滚互斥；拿不到锁快速失败，
# 绝不盲目破锁）。锁随进程退出自动释放；holder 文件只做提示用。
LOCK_FILE="$DEPLOY_RECORDS_DIR/scratch-host-deploy.lock"
LOCK_HOLDER_FILE="$LOCK_FILE.holder"
touch "$LOCK_FILE" || { echo "DEPLOY-FAILED: 建锁文件失败：$LOCK_FILE" >&2; exit 1; }
exec 9<>"$LOCK_FILE"
if ! flock -n 9; then
  HOLDER="$(cat "$LOCK_HOLDER_FILE" 2>/dev/null || echo unknown)"
  echo "DEPLOY-FAILED: 另一部署/回滚正在进行（锁持有者：$HOLDER），请稍后再试；不得盲目破锁" >&2
  exit 1
fi
echo "$$ deploy.sh $NOW" > "$LOCK_HOLDER_FILE" || true

json_escape_str() { # $1 -> JSON 字符串字面量（含引号）；node 不可用时 sed 兜底
  if command -v node >/dev/null 2>&1; then
    printf '%s' "$1" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.stringify(d)))" 2>/dev/null && return 0
  fi
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e ':a;N;$!ba;s/\n/\\n/g' -e 's/\r/\\r/g' -e 's/\t/\\t/g' | sed -e 's/^/"/' -e 's/$/"/'
}

write_record() { # $1=kind $2=status $3=detail-json；写失败返回非零，由调用方决定
  printf '{"time":"%s","kind":"%s","status":"%s","hostSha":"%s","prevSha":"%s","webSha":"%s","imageDigest":"%s","imageId":"%s","prevImageDigest":"%s","prevImageId":"%s","detail":%s}\n' \
    "$NOW" "$1" "$2" "$TARGET_SHA" "${PREV_SHA:-unknown}" "${WEB_SHA:-unknown}" "${IMAGE_DIGEST:-unknown}" "${TARGET_IMAGE_ID:-unknown}" "${PREV_IMAGE_DIGEST:-unknown}" "${PREV_IMAGE_ID:-unknown}" "$3" \
    > "$DEPLOY_RECORDS_DIR/$1-$NOW-$TARGET_SHA.json" || return 1
  echo "记录已写：$DEPLOY_RECORDS_DIR/$1-$NOW-$TARGET_SHA.json"
}

# 公网 web /api/health 的 sha；取不到或无 sha 字段时记 unknown（旧镜像尚无
# sha 字段时不算部署失败，只如实记录）。
web_sha() {
  curl -fsS -m 10 "$WEB_HEALTH_URL" 2>/dev/null \
    | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).sha||'unknown')}catch{console.log('unknown')}})" \
    2>/dev/null || echo unknown
}

# 端口占用探查（任务 B）：直接探监听本身，不依赖旧服务有没有 /health。
# 回显：listening <方法> [pid] 或 not-listening <方法>。
# 方法优先级：ss（能拿 pid）→ fuser（能拿 pid）→ curl 探 /（只能判断有无
# 响应，拿不到 pid；ss/fuser 缺失时明说降级）。ss 未报监听时再用 curl 交叉
# 核对一次，防 ss 无权限静默漏报。
probe_port() {
  local line="" pid="" code=""
  if command -v ss >/dev/null 2>&1; then
    line="$(ss -ltnp 2>/dev/null | grep ":${HOST_PORT} " | head -1 || true)"
    if [ -n "$line" ]; then
      pid="$(printf '%s' "$line" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2 || true)"
      echo "listening ss ${pid:-unknown}"
      return 0
    fi
  elif command -v fuser >/dev/null 2>&1; then
    pid="$(fuser "$HOST_PORT/tcp" 2>/dev/null | tr -s ' ' '\n' | grep -E '^[0-9]+$' | head -1 || true)"
    if [ -n "$pid" ]; then
      echo "listening fuser $pid"
      return 0
    fi
  else
    echo "注意：ss/fuser 均不可用，降级用 curl 探 /（只能判断有无响应，拿不到 pid）" >&2
  fi
  # 注意：curl -w 在连接失败时本身就打印 000（退出码非零），不能再
  # || echo 000——否则会拼成 000000，误判端口被占。只用 || true 兜底。
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:${HOST_PORT}/" 2>/dev/null || true)"
  [ -z "$code" ] && code="000"
  if [ "$code" != "000" ]; then
    echo "listening curl unknown"
  else
    echo "not-listening probe"
  fi
}

# 容器健康校验：/health 200，且 /version.json repoSha 与期望一致
# （期望为空/unknown 时只验 /health，并明说未核对 sha）。
# 返回码：0=通过；1=失败（/health 未 200，或 repoSha 与期望不符）；
# 2=部分通过（/health 200，但 /version.json 取不到/解析失败——旧镜像
# 可能根本没有该接口，repoSha 未核对；不得宣称完全通过）。
verify_container_health() { # $1=期望 repoSha（可空）
  local expect="${1:-}" code="" ver="" sha=""
  for _ in $(seq 1 30); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/health" 2>/dev/null || echo 000)"
    [ "$code" = "200" ] && break
    sleep 2
  done
  [ "$code" = "200" ] || { echo "健康校验：/health 未 200（HTTP $code）" >&2; return 1; }
  ver="$(curl -fsS -m 10 "http://127.0.0.1:$HOST_PORT/version.json" 2>/dev/null || true)"
  if [ -z "$ver" ]; then
    echo "健康校验：/health 200，但 /version.json 取不到（旧镜像可能无该接口），repoSha 未核对" >&2
    return 2
  fi
  sha="$(printf '%s' "$ver" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).repoSha||'')}catch{process.exit(1)}})" 2>/dev/null || true)"
  if [ -z "$sha" ]; then
    echo "健康校验：/health 200，但 /version.json 解析失败或无 repoSha，repoSha 未核对" >&2
    return 2
  fi
  if [ -n "$expect" ] && [ "$expect" != "unknown" ]; then
    [ "$sha" = "$expect" ] || { echo "健康校验：/version.json repoSha=$sha，与期望 $expect 不符" >&2; return 1; }
  else
    echo "健康校验：期望 sha 未知，只核对 /health 200（repoSha=$sha，未比对）"
  fi
  return 0
}

# 静态服务健康校验：/bridge-host.html 200（最多等 60 秒）。
verify_static_health() {
  local code=""
  for _ in $(seq 1 30); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/bridge-host.html" 2>/dev/null || echo 000)"
    [ "$code" = "200" ] && return 0
    sleep 2
  done
  echo "健康校验：/bridge-host.html 未 200（HTTP $code）" >&2
  return 1
}

# 快照是否可用：kind==static 且 argv 非空。只读解析（子 shell 里 source，
# 不污染调用方变量）；快照损坏、kind 不是 static、argv 为空都算不可用。
snapshot_usable() { # $1=快照文件
  local f="$1"
  [ -f "$f" ] || return 1
  ( SNAPSHOT_KIND="unknown"; SNAPSHOT_ARGV=()
    source "$f" 2>/dev/null || exit 1
    [ "$SNAPSHOT_KIND" = "static" ] && [ "${#SNAPSHOT_ARGV[@]}" -gt 0 ] && [ -n "${SNAPSHOT_ARGV[0]:-}" ] ) 2>/dev/null
}

# 按新到旧扫 $BACKUP_ROOT/gui-dist-backup-*，输出第一份可用静态快照路径；
# 没有返回 1。$2 给出时跳过该备份目录（§2 沿用逻辑用）。
find_usable_snapshot() { # [$1=跳过的备份目录]
  local skip="${1:-}" dir snap
  for dir in $(ls -d "$BACKUP_ROOT"/gui-dist-backup-* 2>/dev/null | sort -r); do
    [ -n "$skip" ] && [ "$dir" = "$skip" ] && continue
    snap="$dir/host-service-snapshot.sh"
    if snapshot_usable "$snap"; then printf '%s\n' "$snap"; return 0; fi
  done
  return 1
}

# 按可用静态快照恢复旧静态服务（与 rollback.sh 第 3 路同等纪律）：
# 先看旧服务是否还在（/bridge-host.html 已 200 就不用重拉）；端口被占时
# 只杀与快照 cmdline 核对一致的监听者，识别不出或对不上就停下，什么都不
# 杀、绝不用无差别清端口。成功（已拉起且 /bridge-host.html 200）返回 0。
restore_static_from_snapshot() { # $1=快照文件
  local snap="$1"
  SNAPSHOT_TIME="unknown"; SNAPSHOT_PORT="unknown"; SNAPSHOT_PROBE="unknown"
  SNAPSHOT_PID="unknown"; SNAPSHOT_KIND="unknown"; SNAPSHOT_CMDLINE="unknown"; SNAPSHOT_CWD="unknown"
  SNAPSHOT_ARGV=()
  local SNAPSHOT_OK=1
  # shellcheck disable=SC1090
  source "$snap" 2>/dev/null || SNAPSHOT_OK=0
  if [ "$SNAPSHOT_OK" = 0 ]; then
    echo "静态恢复：快照文件损坏（无法解析），无法拉起旧静态服务" >&2
    return 1
  fi
  if [ "$SNAPSHOT_KIND" != "static" ]; then
    echo "静态恢复：快照 kind 不是 static（$SNAPSHOT_KIND），不拉起" >&2
    return 1
  fi
  if [ "${#SNAPSHOT_ARGV[@]}" -eq 0 ] || [ -z "${SNAPSHOT_ARGV[0]:-}" ]; then
    echo "静态恢复：快照无可用启动命令（argv 为空），无法拉起旧静态服务" >&2
    return 1
  fi
  if curl -fsS -m 5 "http://127.0.0.1:$HOST_PORT/bridge-host.html" >/dev/null 2>&1; then
    echo "静态恢复：旧静态服务仍在运行（/bridge-host.html 200），不用重拉"
    return 0
  fi
  local STATIC_CWD="$SNAPSHOT_CWD"
  if [ "$STATIC_CWD" = "unknown" ] || [ ! -d "$STATIC_CWD" ]; then
    echo "注意：快照工作目录不可用（$STATIC_CWD），改用恢复后的 $GUI_DIST_DIR"
    STATIC_CWD="$GUI_DIST_DIR"
  fi
  # 端口被占时只杀核对得上的监听者：取 pid + cmdline，与快照比对一致且
  # kind 为 static 才 kill 该确切 pid；识别不出或对不上就停下，什么都不杀。
  local PORT_PROBE LISTENER_PID LISTENER_CMD
  PORT_PROBE="$(probe_port)"
  if [ "${PORT_PROBE%% *}" = "listening" ]; then
    LISTENER_PID="$(printf '%s' "$PORT_PROBE" | awk '{print $3}')"
    if [ -n "$LISTENER_PID" ] && [ "$LISTENER_PID" != "unknown" ] && [[ "$LISTENER_PID" =~ ^[0-9]+$ ]]; then
      LISTENER_CMD="$(ps -o args= -p "$LISTENER_PID" 2>/dev/null || true)"
      if [ -n "$LISTENER_CMD" ] && [ "$LISTENER_CMD" = "$SNAPSHOT_CMDLINE" ]; then
        echo "静态恢复：停掉与快照一致的旧监听者（pid $LISTENER_PID）"
        kill "$LISTENER_PID" 2>/dev/null || true
        sleep 1
      else
        echo "静态恢复：端口 $HOST_PORT 仍被占（$PORT_PROBE），监听者与快照对不上（或识别不出），按纪律不杀任何进程" >&2
        return 1
      fi
    else
      echo "静态恢复：端口 $HOST_PORT 仍被占（$PORT_PROBE），拿不到监听者 pid，按纪律不杀任何进程" >&2
      return 1
    fi
    PORT_PROBE="$(probe_port)"
    if [ "${PORT_PROBE%% *}" = "listening" ]; then
      echo "静态恢复：端口 $HOST_PORT 在停掉核对过的监听者后仍被占（$PORT_PROBE）" >&2
      return 1
    fi
  fi
  echo "静态恢复：按快照拉起旧静态服务：cd $STATIC_CWD && ${SNAPSHOT_ARGV[*]}"
  rm -f /tmp/kc-host-static.pid
  # 注意：nohup 必须单独后台化（分号分隔），$! 才是 python 本身的 pid；
  # 写成 (cd ... && nohup ... & echo $!) 时 & 会把整个 && 链后台化，$!
  # 拿到的是立刻退出的子 shell pid，失败清理与测试清理都杀不到真进程。
  (cd "$STATIC_CWD" || exit 1; nohup "${SNAPSHOT_ARGV[@]}" >/tmp/kc-host-static.log 2>&1 < /dev/null 9>&- & echo $! > /tmp/kc-host-static.pid) || true
  local STATIC_PID
  STATIC_PID="$(cat /tmp/kc-host-static.pid 2>/dev/null || echo unknown)"
  echo "旧静态服务已拉起（pid $STATIC_PID），日志 /tmp/kc-host-static.log"
  if verify_static_health; then
    echo "静态恢复：旧静态服务已恢复（/bridge-host.html 200，pid $STATIC_PID）"
    return 0
  fi
  echo "静态恢复：旧静态服务拉起后 /bridge-host.html 未 200" >&2
  # 只杀核对得上的进程（命令行与快照一致），不杀错 pid。
  if [ "$STATIC_PID" != "unknown" ] && [[ "$STATIC_PID" =~ ^[0-9]+$ ]] \
      && [ "$(ps -o args= -p "$STATIC_PID" 2>/dev/null || true)" = "$SNAPSHOT_CMDLINE" ]; then
    kill "$STATIC_PID" 2>/dev/null || true
  fi
  return 1
}

rollback_to_prev() { # $1=原因；绝不因自身某步失败而中途 abort：记录无论如何都写
  local reason="$1" rb_status="ok" rb_note="rolled back and verified"
  echo "DEPLOY-FAILED: $reason" >&2
  echo "== 回滚：停新容器、重启旧容器 =="
  docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
  docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true
  if docker ps -a --format '{{.Names}}' | grep -qx "$PREV_NAME"; then
    if docker start "$PREV_NAME" >/dev/null 2>&1; then
      if docker rename "$PREV_NAME" "$CONTAINER_NAME" >/dev/null 2>&1; then
        echo "旧容器已恢复为 $CONTAINER_NAME"
        # 注意：不能写成 verify...; vrc=$? ——set -e 下函数返回非零会直接
        # 退出脚本，vrc=$? 执行不到；必须用 || 承接返回值。
        vrc=0
        verify_container_health "${PREV_SHA:-}" || vrc=$?
        if [ "$vrc" = 0 ]; then
          echo "回滚校验通过：旧容器 /health 200 且 repoSha 与期望一致"
        elif [ "$vrc" = 2 ]; then
          echo "回滚部分通过：旧容器已恢复、/health 200，但 repoSha 未核对（旧镜像无可用 /version.json），请人工核对版本" >&2
          rb_status="partial"; rb_note="restored, /health 200, repoSha not verified"
        else
          echo "回滚异常：旧容器已恢复但健康校验未通过" >&2
          rb_status="failed"; rb_note="restored but health check failed"
        fi
      else
        echo "回滚异常：旧容器已启动但改名回 $CONTAINER_NAME 失败（仍叫 $PREV_NAME）" >&2
        rb_status="failed"; rb_note="old container started but rename back failed"
      fi
    else
      echo "回滚异常：旧容器 $PREV_NAME 启动失败" >&2
      rb_status="failed"; rb_note="old container start failed"
    fi
  else
    echo "无旧容器可恢复（部署前即无容器）" >&2
    rb_status="none"; rb_note="no prev container"
    # 首次迁移：无旧容器时，按可用静态快照恢复旧静态服务（与 rollback.sh
    # 第 3 路同等纪律，验 /bridge-host.html 200），再如实报结果。
    RESTORE_SNAP="$(find_usable_snapshot || true)"
    if [ -n "$RESTORE_SNAP" ]; then
      echo "回滚：无旧容器，尝试按可用静态快照恢复旧静态服务（$RESTORE_SNAP）"
      if restore_static_from_snapshot "$RESTORE_SNAP"; then
        rb_status="ok"; rb_note="no prev container; old static service restored from snapshot"
      else
        rb_note="no prev container; static snapshot restore failed"
        echo "回滚：按快照恢复旧静态服务失败，宿主当前未运行，须人工处理" >&2
      fi
    elif curl -fsS -m 5 "http://127.0.0.1:$HOST_PORT/bridge-host.html" >/dev/null 2>&1; then
      echo "旧静态服务仍在运行（/bridge-host.html 200，未被动过），宿主仍可访问；须人工确认后续" >&2
      rb_note="no prev container; static service intact"
    else
      echo "宿主当前未运行，须人工处理" >&2
      rb_note="no prev container; host down"
    fi
  fi
  WEB_SHA="$(web_sha)"
  local rec_status="failed"
  [ "$rb_status" = "failed" ] && rec_status="rollback-failed"
  if ! write_record rollback "$rec_status" "{\"reason\":$(json_escape_str "$reason"),\"rollback\":\"$rb_status\",\"note\":$(json_escape_str "$rb_note")}"; then
    echo "警告：回滚记录写失败（$DEPLOY_RECORDS_DIR），回滚结果以本输出为准" >&2
  fi
  if [ "$rb_status" = "failed" ]; then
    echo "DEPLOY-FAILED 且 ROLLBACK-FAILED：回滚未通过校验，须人工处理" >&2
    exit 3
  fi
  exit 1
}

# 当前运行容器的镜像信息（容器不存在时为空/unknown）。
container_exists() { docker ps -a --format '{{.Names}}' 2>/dev/null | grep -qx "$CONTAINER_NAME"; }
container_running() { docker ps --format '{{.Names}}' 2>/dev/null | grep -qx "$CONTAINER_NAME"; }
sanitize_digest() { # $1 -> digest 或 unknown（去掉 docker 模板的空值标记）
  case "${1:-}" in ""|"<no value>"|"<nil>") echo "unknown" ;; *) printf '%s' "$1" ;; esac
}
current_sha() { # 镜像 tag 尾部 SHA（只做回退比对与记录，主比对走 digest）
  docker inspect -f '{{.Config.Image}}' "$CONTAINER_NAME" 2>/dev/null | grep -o '[0-9a-f]\{40\}$' || true
}
PREV_SHA="$(current_sha)"
PREV_IMAGE_ID="unknown"
PREV_IMAGE_DIGEST="unknown"
if container_exists; then
  PREV_IMAGE_ID="$(docker inspect -f '{{.Image}}' "$CONTAINER_NAME" 2>/dev/null || echo unknown)"
  PREV_IMAGE_ID="$(sanitize_digest "$PREV_IMAGE_ID")"
  if [ "$PREV_IMAGE_ID" != "unknown" ]; then
    PREV_IMAGE_DIGEST="$(sanitize_digest "$(docker inspect -f '{{index .RepoDigests 0}}' "$PREV_IMAGE_ID" 2>/dev/null || echo unknown)")"
  fi
fi

# 0. 残留检查：上次未完成的部署留下的 prev 容器在，先人工查清再重试。
if docker ps -a --format '{{.Names}}' | grep -qx "$PREV_NAME"; then
  echo "DEPLOY-FAILED: 已存在 $PREV_NAME（上次未完成的部署残留），先人工查清再重试" >&2
  exit 1
fi

# 0b. 端口占用检查（无运行容器时才探：运行容器占着端口是正常的）。
# 旧 cors-server.py 没有 /health，/health 探法会漏判；这里直接探监听本身。
if ! container_running; then
  PORT_PROBE="$(probe_port)"
  if [ "${PORT_PROBE%% *}" = "listening" ]; then
    echo "DEPLOY-FAILED: $HOST_PORT 已被非 docker 进程占用（$PORT_PROBE），疑似旧静态服务；先按激活清单停掉它再部署，不得强行顶掉。本次未动任何东西。" >&2
    exit 1
  fi
  echo "端口检查通过：$HOST_PORT 无监听（$PORT_PROBE）"
fi

# 1. 拉目标镜像（失败即停、保旧版）；随后取目标 digest。
echo "== 拉镜像 $IMAGE:$TARGET_SHA =="
docker pull "$IMAGE:$TARGET_SHA" || { echo "DEPLOY-FAILED: docker pull 失败，旧版未动" >&2; exit 1; }
TARGET_IMAGE_ID="$(sanitize_digest "$(docker inspect -f '{{.Id}}' "$IMAGE:$TARGET_SHA" 2>/dev/null || echo unknown)")"
IMAGE_DIGEST="$(sanitize_digest "$(docker inspect -f '{{index .RepoDigests 0}}' "$IMAGE:$TARGET_SHA" 2>/dev/null || echo unknown)")"

# 1b. NO-OP 判定：四项必须同时满足才 no-op——(a) 镜像 digest/id 与目标
# 一致；(b) 容器正在运行；(c) 健康检查通过（/health 200）；(d) 线上版本
# 正确（/version.json repoSha == TARGET_SHA）。任一项不满足 → 不 NO-OP，
# 打印原因、继续部署。digest/imageId 取不到时绝不凭 tag SHA 宣告 NO-OP
#（tag 会漂移，tag 相同不等于镜像相同）。
echo "== NO-OP 检查（四项须同时满足）=="
NOOP_FAIL=""
# (a) 镜像 digest/id 与目标一致
if [ "$TARGET_IMAGE_ID" = "unknown" ] || [ "$PREV_IMAGE_ID" = "unknown" ]; then
  NOOP_FAIL="镜像 digest/imageId 取不到（当前 imageId=$PREV_IMAGE_ID，目标 imageId=$TARGET_IMAGE_ID），不得仅凭 tag SHA 宣告 NO-OP"
elif [ "$TARGET_IMAGE_ID" != "$PREV_IMAGE_ID" ]; then
  NOOP_FAIL="镜像不一致（当前 imageId=$PREV_IMAGE_ID，目标 imageId=$TARGET_IMAGE_ID）"
else
  echo "NO-OP 检查 (a) 镜像一致：imageId $TARGET_IMAGE_ID"
fi
# (b) 容器正在运行
if [ -z "$NOOP_FAIL" ]; then
  if container_running; then
    echo "NO-OP 检查 (b) 容器正在运行：$CONTAINER_NAME"
  else
    NOOP_FAIL="容器 $CONTAINER_NAME 未在运行"
  fi
fi
# (c) 健康检查通过（/health 200；单次探查——容器本应在运行中，探不到就
# 部署，不拿重试去凑通过）
if [ -z "$NOOP_FAIL" ]; then
  NOOP_HEALTH_CODE="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/health" 2>/dev/null || echo 000)"
  if [ "$NOOP_HEALTH_CODE" = "200" ]; then
    echo "NO-OP 检查 (c) 健康检查通过：/health 200"
  else
    NOOP_FAIL="/health 未 200（HTTP $NOOP_HEALTH_CODE）"
  fi
fi
# (d) 线上版本正确（/version.json repoSha == TARGET_SHA）
if [ -z "$NOOP_FAIL" ]; then
  NOOP_VERSION="$(curl -fsS -m 10 "http://127.0.0.1:$HOST_PORT/version.json" 2>/dev/null || true)"
  NOOP_SHA="$(printf '%s' "$NOOP_VERSION" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).repoSha||'')}catch{process.exit(1)}})" 2>/dev/null || true)"
  if [ -z "$NOOP_SHA" ]; then
    NOOP_FAIL="/version.json 取不到/解析失败或无 repoSha，线上版本未核对"
  elif [ "$NOOP_SHA" != "$TARGET_SHA" ]; then
    NOOP_FAIL="/version.json repoSha=$NOOP_SHA，与目标 $TARGET_SHA 不符"
  else
    echo "NO-OP 检查 (d) 线上版本正确：repoSha=$TARGET_SHA"
  fi
fi
if [ -n "$NOOP_FAIL" ]; then
  echo "不 NO-OP：$NOOP_FAIL，继续部署"
else
  echo "NO-OP: 四项全部满足（镜像一致、容器运行中、/health 200、repoSha=$TARGET_SHA），不做任何事"
  exit 0
fi

# 2. 先备份 live gui-dist（§3.1 校验不通过即停，不进入部署）。
echo "== 备份 live gui-dist =="
bash "$SCRIPT_DIR/backup.sh"
# 首次迁移保护：本次备份的快照若不可用（旧静态服务已停后才取，快照为空，
# kind 不是 static 或 argv 为空），不得让它遮住更早备份里的好快照——把
# 更早备份里最近一份可用静态快照沿用进本次备份目录（附来源说明），回滚
# 第 3 路才能找到它；更早备份里也没有可用快照时只警告，不停部署。
NEW_BACKUP_DIR="$(ls -d "$BACKUP_ROOT"/gui-dist-backup-* 2>/dev/null | sort | tail -1)"
NEW_SNAP="$NEW_BACKUP_DIR/host-service-snapshot.sh"
if ! snapshot_usable "$NEW_SNAP"; then
  OLD_SNAP="$(find_usable_snapshot "$NEW_BACKUP_DIR" || true)"
  if [ -n "$OLD_SNAP" ]; then
    { echo "# 注意：本次备份时旧静态服务已停，快照为空；为防空快照遮住好快照，沿用更早备份的可用静态快照（来源：$OLD_SNAP），回滚时按它恢复旧静态服务。"; cat "$OLD_SNAP"; } > "$NEW_SNAP"
    echo "备份快照为空，已沿用更早备份的可用静态快照（$OLD_SNAP）"
  else
    echo "警告：本次备份快照为空，且更早备份里也没有可用静态快照；回滚时无法恢复旧静态服务" >&2
  fi
fi

# 3. 停旧容器但先不删（改名保留为回滚对象）。
if container_exists; then
  echo "== 停旧容器（保留为 $PREV_NAME）=="
  if ! docker stop "$CONTAINER_NAME" >/dev/null; then
    echo "DEPLOY-FAILED: 停旧容器失败，旧容器未改名、未被删除，须人工查清" >&2
    exit 1
  fi
  if ! docker rename "$CONTAINER_NAME" "$PREV_NAME" >/dev/null; then
    echo "DEPLOY-FAILED: 旧容器已停但改名失败，尝试把它起回原名" >&2
    docker start "$CONTAINER_NAME" >/dev/null 2>&1 || echo "DEPLOY-FAILED: 旧容器起回原名也失败（已停在原名下），须人工处理" >&2
    exit 1
  fi
fi

# 4. 起新容器：只读 bind-mount starter，生产环境变量。
#    切换点之后：docker run 失败也走回滚（旧容器已停下改名，直接退出会丢服务）。
echo "== 起新容器 $CONTAINER_NAME（$TARGET_SHA）=="
docker run -d --name "$CONTAINER_NAME" --restart unless-stopped \
  -p "$HOST_PORT:8602" \
  -v "$STARTER_FILE:/app/site/dance-show-starter.sb3:ro" \
  -e SCRATCH_HOST_MODE=prod \
  -e SCRATCH_PARENT_ORIGIN="$PARENT_ORIGIN" \
  -e SCRATCH_PORT=8602 \
  -e SCRATCH_BIND=0.0.0.0 \
  "$IMAGE:$TARGET_SHA" >/dev/null \
  || rollback_to_prev "docker run 失败（新容器未起）"

# 5. 健康与契约冒烟（任一失败即回滚；curl 取数、node 解析失败同样走回滚，
#    不得因 set -e 直接退出丢掉旧容器）。
echo "== 验新容器 =="
code=""
for _ in $(seq 1 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/health" 2>/dev/null || echo 000)"
  [ "$code" = "200" ] && break
  sleep 2
done
[ "$code" = "200" ] || rollback_to_prev "/health 未 200（HTTP $code）"
HOST_VERSION="$(curl -fsS -m 10 "http://127.0.0.1:$HOST_PORT/version.json" 2>/dev/null || true)"
[ -n "$HOST_VERSION" ] || rollback_to_prev "/version.json 取不到"
HOST_SHA="$(printf '%s' "$HOST_VERSION" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).repoSha||'')}catch{process.exit(1)}})" 2>/dev/null || true)"
[ -n "$HOST_SHA" ] || rollback_to_prev "/version.json 解析失败或无 repoSha"
[ "$HOST_SHA" = "$TARGET_SHA" ] || rollback_to_prev "/version.json repoSha=$HOST_SHA，与目标 $TARGET_SHA 不符"
STARTER_PRESENT="$(printf '%s' "$HOST_VERSION" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).starterPresent)}catch{process.exit(1)}})" 2>/dev/null || true)"
[ -n "$STARTER_PRESENT" ] || rollback_to_prev "/version.json starterPresent 解析失败"
[ "$STARTER_PRESENT" = "true" ] || rollback_to_prev "/version.json starterPresent 非 true（starter 未挂载）"
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/bridge-host.html" 2>/dev/null || echo 000)" = "200" ] \
  || rollback_to_prev "/bridge-host.html 未 200"
curl -s -D - -o /dev/null "http://127.0.0.1:$HOST_PORT/bridge-host.html" 2>/dev/null | tr -d '\r' | grep -qi '^access-control-allow-origin: \*$' \
  || rollback_to_prev "/bridge-host.html 缺 CORS *"
curl -s "http://127.0.0.1:$HOST_PORT/config.js" 2>/dev/null | grep -Fq "$PARENT_ORIGIN" \
  || rollback_to_prev "/config.js 父 origin 不对"
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HOST_PORT/dance-show-starter.sb3" 2>/dev/null || echo 000)" = "200" ] \
  || rollback_to_prev "/dance-show-starter.sb3 未 200（starter 未挂载或文件不对）"

# 6. 通过：先写部署记录（旧容器仍保留为 $PREV_NAME，可回滚），再删旧
# 容器。记录写失败 → 回滚（旧容器仍可恢复）；删旧容器失败只警告不回滚
# （部署已验证且已记录，旧容器残留待人工清理）。
echo "== 冒烟通过，先写部署记录（旧容器仍保留为 $PREV_NAME）=="
WEB_SHA="$(web_sha)"
write_record deploy ok '{"health":200,"starterPresent":true,"contractSmoke":"pass"}' \
  || rollback_to_prev "部署记录写失败（冒烟已通过，但记录落不下，按 fail-closed 回滚）"
echo "== 记录已写，删旧容器 =="
if docker ps -a --format '{{.Names}}' | grep -qx "$PREV_NAME"; then
  if ! docker rm "$PREV_NAME" >/dev/null 2>&1; then
    echo "警告：部署已验证且已记录，但删旧容器 $PREV_NAME 失败（残留待人工清理），不回滚" >&2
  fi
fi
echo "DEPLOYED: host $TARGET_SHA（digest ${IMAGE_DIGEST}），webSha=${WEB_SHA}"
