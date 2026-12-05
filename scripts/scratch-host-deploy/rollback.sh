#!/usr/bin/env bash
# rollback.sh — 宿主回滚（SYS-125）。
# 只写进仓库、不在 CI 跑；在 back-instabox 上由部署方以 bash 执行。
# 先按备份恢复 gui-dist（live 移到带时间戳的残留目录，不直接删），再按
# 以下顺序恢复服务（以实际存在者为准，如实报告；任一恢复成功都必须先过
# 健康校验才可宣称 ROLLBACK-OK）：
#   1. 存在 scratch-host-prev 容器：停当前容器、起旧容器、改回原名，
#      验 /health 200 且 /version.json repoSha 为旧容器镜像 SHA；
#      起/改名失败时不 abort，继续试下一路；
#   2. 有部署记录：用记录里的上一成功镜像 digest（prevImageDigest，
#      没有时退回 prevSha tag）重新 docker run（同 env、同只读 starter
#      挂载），验 /health 200 且 repoSha 为 prevSha；digest 先归一化：含 @
#      的完整引用原样用，裸 sha256:<64 位 hex> 拼 $IMAGE@值，怪值走 tag 回退；
#   3. 有旧静态服务快照（backup.sh 写的 host-service-snapshot.sh，按新到
#      旧在全部备份里找最近一份可用静态快照，最新备份的空快照不直接判该路
#      不可用）：端口被占时只杀与快照 cmdline 核对一致的监听者，识别不出
#      或对不上就停下、什么都不杀，再按快照 argv 把旧 cors-server.py 静态
#      服务重新拉起来，验 /bridge-host.html 200。快照缺失、监听者是
#      docker-proxy、或 argv 不可用时明确报错，不得谎称已恢复。
#   三路都不可用时 ROLLBACK-FAILED，不编造一个旧版。
# 与 deploy.sh 共用同一互斥锁（拿不到锁快速失败，不得盲目破锁）。
# 人工回滚也会写一份 rollback-manual-<时间>-<pid>.json 到部署记录目录。
#
# 用法：bash rollback.sh [备份目录]
#   默认用 $BACKUP_ROOT 下最新的 gui-dist-backup-* 目录。
# 环境变量：CONTAINER_NAME（默认 scratch-host）、BACKUP_ROOT（必需）、
#   GUI_DIST_DIR（必需）、HOST_PORT（默认 8602）、
#   DEPLOY_RECORDS_DIR（默认 $BACKUP_ROOT/deploy-records）、
#   IMAGE（默认 ghcr.io/hellomrduan/kidscoding-scratch-host）、
#   PARENT_ORIGIN（默认 https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech）、
#   STARTER_FILE（容器重起路径必需，须存在且非空）。
set -euo pipefail

CONTAINER_NAME="${CONTAINER_NAME:-scratch-host}"
PREV_NAME="${CONTAINER_NAME}-prev"
BACKUP_ROOT="${BACKUP_ROOT:?须设置 BACKUP_ROOT}"
GUI_DIST_DIR="${GUI_DIST_DIR:?须设置 GUI_DIST_DIR}"
HOST_PORT="${HOST_PORT:-8602}"
DEPLOY_RECORDS_DIR="${DEPLOY_RECORDS_DIR:-$BACKUP_ROOT/deploy-records}"
IMAGE="${IMAGE:-ghcr.io/hellomrduan/kidscoding-scratch-host}"
PARENT_ORIGIN="${PARENT_ORIGIN:-https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech}"
BACKUP_DIR="${1:-$(ls -d "$BACKUP_ROOT"/gui-dist-backup-* 2>/dev/null | sort | tail -1)}"
NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
mkdir -p "$DEPLOY_RECORDS_DIR"

command -v flock >/dev/null || { echo "ROLLBACK-FAILED: 本机无 flock（util-linux），无法加互斥锁" >&2; exit 1; }
LOCK_FILE="$DEPLOY_RECORDS_DIR/scratch-host-deploy.lock"
LOCK_HOLDER_FILE="$LOCK_FILE.holder"
touch "$LOCK_FILE" || { echo "ROLLBACK-FAILED: 建锁文件失败：$LOCK_FILE" >&2; exit 1; }
exec 9<>"$LOCK_FILE"
if ! flock -n 9; then
  HOLDER="$(cat "$LOCK_HOLDER_FILE" 2>/dev/null || echo unknown)"
  echo "ROLLBACK-FAILED: 另一部署/回滚正在进行（锁持有者：$HOLDER），请稍后再试；不得盲目破锁" >&2
  exit 1
fi
echo "$$ rollback.sh $NOW" > "$LOCK_HOLDER_FILE" || true

json_escape_str() { # $1 -> JSON 字符串字面量（含引号）；无 node 时 sed 兜底
  if command -v node >/dev/null 2>&1; then
    printf '%s' "$1" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.stringify(d)))" 2>/dev/null && return 0
  fi
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e ':a;N;$!ba;s/\n/\\n/g' -e 's/\r/\\r/g' -e 's/\t/\\t/g' | sed -e 's/^/"/' -e 's/$/"/'
}

write_record() { # $1=status $2=method $3=detail-json；写失败只警告，不 abort 回滚
  printf '{"time":"%s","kind":"rollback-manual","status":"%s","method":"%s","detail":%s}\n' \
    "$NOW" "$1" "$2" "$3" > "$DEPLOY_RECORDS_DIR/rollback-manual-$NOW-$$.json" \
    && echo "记录已写：$DEPLOY_RECORDS_DIR/rollback-manual-$NOW-$$.json" \
    || echo "警告：回滚记录写失败（$DEPLOY_RECORDS_DIR），回滚结果以本输出为准" >&2
}

# 端口占用探查（与 deploy.sh 同逻辑）：直接探监听本身，不依赖 /health。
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
# 可能根本没有该接口，repoSha 未核对；不得宣称 ROLLBACK-OK）。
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
# $1 给出时优先看该备份目录（仍不可用才往更早的找）；没有返回 1。
find_usable_snapshot() { # [$1=优先的备份目录]
  local first="${1:-}" dir snap
  if [ -n "$first" ]; then
    snap="$first/host-service-snapshot.sh"
    if snapshot_usable "$snap"; then printf '%s\n' "$snap"; return 0; fi
  fi
  for dir in $(ls -d "$BACKUP_ROOT"/gui-dist-backup-* 2>/dev/null | sort -r); do
    [ -n "$first" ] && [ "$dir" = "$first" ] && continue
    snap="$dir/host-service-snapshot.sh"
    if snapshot_usable "$snap"; then printf '%s\n' "$snap"; return 0; fi
  done
  return 1
}

stop_current_container() { # 停掉并删掉当前容器（失败的部署残留）；失败不 abort
  docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
  docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true
}

[ -n "$BACKUP_DIR" ] && [ -d "$BACKUP_DIR" ] || { echo "ROLLBACK-FAILED: 找不到可用备份（$BACKUP_DIR）" >&2; exit 1; }
echo "回滚备份：$BACKUP_DIR"
# 备份自检：入口可读、starter 存在且非空（与 backup.sh §3.1 同标准）。
[ -f "$BACKUP_DIR/bridge-host.html" ] || { echo "ROLLBACK-FAILED: 备份缺 bridge-host.html" >&2; exit 1; }
head -c 200 "$BACKUP_DIR/bridge-host.html" >/dev/null || { echo "ROLLBACK-FAILED: 备份 bridge-host.html 读不出" >&2; exit 1; }
[ -s "$BACKUP_DIR/dance-show-starter.sb3" ] || { echo "ROLLBACK-FAILED: 备份缺 dance-show-starter.sb3 或大小为 0" >&2; exit 1; }

# 恢复 gui-dist：先把 live 移到带时间戳的残留目录（不直接删），再拷回备份。
# 注意：若旧静态服务还在跑，它服务的是被移走的旧目录；下面的静态恢复路
# 径会重启它，改从恢复后的目录提供服务。
STASH="$GUI_DIST_DIR-broken-$(date +%Y%m%d-%H%M%S)"
if [ -d "$GUI_DIST_DIR" ]; then
  mv "$GUI_DIST_DIR" "$STASH"
  echo "live gui-dist 已移到 $STASH（未删除）"
fi
cp -a "$BACKUP_DIR" "$GUI_DIST_DIR"
echo "gui-dist 已从备份恢复"

# ---- 第 1 路：重启旧容器 ----
if docker ps -a --format '{{.Names}}' 2>/dev/null | grep -qx "$PREV_NAME"; then
  echo "== 回滚第 1 路：重启旧容器 $PREV_NAME =="
  PREV_SHA_REC="$(docker inspect -f '{{.Config.Image}}' "$PREV_NAME" 2>/dev/null | grep -o '[0-9a-f]\{40\}$' || true)"
  stop_current_container
  if docker start "$PREV_NAME" >/dev/null 2>&1; then
    if docker rename "$PREV_NAME" "$CONTAINER_NAME" >/dev/null 2>&1; then
      # 注意：不能写成 verify...; vrc=$? ——set -e 下函数返回非零会直接
      # 退出脚本，vrc=$? 执行不到；必须用 || 承接返回值。
      vrc=0
      verify_container_health "$PREV_SHA_REC" || vrc=$?
      if [ "$vrc" = 0 ]; then
        docker inspect -f 'image={{.Config.Image}} status={{.State.Status}}' "$CONTAINER_NAME"
        echo "ROLLBACK-OK: 旧容器已恢复为 $CONTAINER_NAME（健康校验通过）"
        write_record ok "prev-container" "{\"prevSha\":$(json_escape_str "${PREV_SHA_REC:-unknown}")}"
        exit 0
      elif [ "$vrc" = 2 ]; then
        echo "ROLLBACK-PARTIAL: 旧容器已恢复为 $CONTAINER_NAME、/health 200，但 repoSha 未核对（旧镜像无可用 /version.json），请人工核对版本"
        write_record partial "prev-container" "{\"prevSha\":$(json_escape_str "${PREV_SHA_REC:-unknown}")}"
        exit 2
      fi
      echo "第 1 路失败：旧容器已恢复但健康校验未通过，继续试下一路" >&2
    else
      echo "第 1 路失败：旧容器已启动但改名回 $CONTAINER_NAME 失败（仍叫 $PREV_NAME），继续试下一路" >&2
    fi
  else
    echo "第 1 路失败：旧容器 $PREV_NAME 启动失败，继续试下一路" >&2
  fi
fi

# ---- 第 2 路：用部署记录里的上一成功镜像 digest 重新 run ----
LAST_DEPLOY="$(ls -t "$DEPLOY_RECORDS_DIR"/deploy-*.json 2>/dev/null | head -1 || true)"
if [ -n "$LAST_DEPLOY" ]; then
  echo "== 回滚第 2 路：按部署记录重起上版镜像（$LAST_DEPLOY）=="
  PREV_DIGEST_REC="$(grep -o '"prevImageDigest":"[^"]*"' "$LAST_DEPLOY" 2>/dev/null | head -1 | sed 's/.*"prevImageDigest":"//;s/"$//' || true)"
  PREV_SHA_REC="$(grep -o '"prevSha":"[^"]*"' "$LAST_DEPLOY" 2>/dev/null | head -1 | sed 's/.*"prevSha":"//;s/"$//' || true)"
  # digest 归一化（部署记录写侧存的是 docker 原样返回的完整 RepoDigest）：
  # 含 @ 的是完整引用（ghcr.io/...@sha256:<hex>），原样用；裸 sha256:<64 位
  # hex 拼 $IMAGE@值；其他怪值不可用，走 prevSha tag 回退（带漂移警告）。
  RUN_REF=""
  if [ -n "$PREV_DIGEST_REC" ] && [ "$PREV_DIGEST_REC" != "unknown" ]; then
    case "$PREV_DIGEST_REC" in
      *@*) RUN_REF="$PREV_DIGEST_REC" ;;
      *) if [[ "$PREV_DIGEST_REC" =~ ^sha256:[0-9a-f]{64}$ ]]; then
           RUN_REF="$IMAGE@$PREV_DIGEST_REC"
         else
           echo "注意：记录里的 prevImageDigest 为怪值（$PREV_DIGEST_REC），不可作镜像引用，退回 prevSha tag" >&2
         fi ;;
    esac
  fi
  if [ -z "$RUN_REF" ] && [[ "${PREV_SHA_REC:-}" =~ ^[0-9a-f]{40}$ ]]; then
    if [ -z "${PREV_DIGEST_REC:-}" ] || [ "$PREV_DIGEST_REC" = "unknown" ]; then
      echo "注意：记录里无上一成功镜像 digest，退回 prevSha tag（tag 漂移时可能不是原镜像）"
    fi
    RUN_REF="$IMAGE:$PREV_SHA_REC"
  fi
  if [ -n "$RUN_REF" ]; then
    if [ -n "${STARTER_FILE:-}" ] && [ -f "$STARTER_FILE" ] && [ -s "$STARTER_FILE" ]; then
      stop_current_container
      if docker run -d --name "$CONTAINER_NAME" --restart unless-stopped \
          -p "$HOST_PORT:8602" \
          -v "$STARTER_FILE:/app/site/dance-show-starter.sb3:ro" \
          -e SCRATCH_HOST_MODE=prod \
          -e SCRATCH_PARENT_ORIGIN="$PARENT_ORIGIN" \
          -e SCRATCH_PORT=8602 \
          -e SCRATCH_BIND=0.0.0.0 \
          "$RUN_REF" >/dev/null 2>&1; then
        # 注意：不能写成 verify...; vrc=$? ——set -e 下函数返回非零会直接
        # 退出脚本，vrc=$? 执行不到；必须用 || 承接返回值。
        vrc=0
        verify_container_health "$PREV_SHA_REC" || vrc=$?
        if [ "$vrc" = 0 ]; then
          echo "ROLLBACK-OK: 已用上一成功镜像 $RUN_REF 重起 $CONTAINER_NAME（健康校验通过）"
          write_record ok "prev-image" "{\"runRef\":$(json_escape_str "$RUN_REF"),\"prevSha\":$(json_escape_str "${PREV_SHA_REC:-unknown}")}"
          exit 0
        elif [ "$vrc" = 2 ]; then
          echo "ROLLBACK-PARTIAL: 已用上一成功镜像 $RUN_REF 重起 $CONTAINER_NAME、/health 200，但 repoSha 未核对（镜像无可用 /version.json），请人工核对版本"
          write_record partial "prev-image" "{\"runRef\":$(json_escape_str "$RUN_REF"),\"prevSha\":$(json_escape_str "${PREV_SHA_REC:-unknown}")}"
          exit 2
        fi
        echo "第 2 路失败：容器已起但健康校验未通过，继续试下一路" >&2
        stop_current_container
      else
        echo "第 2 路失败：docker run $RUN_REF 失败，继续试下一路" >&2
      fi
    else
      echo "第 2 路跳过：STARTER_FILE 未设置或不存在/为空，无法按 deploy.sh 同款挂载重起容器" >&2
    fi
  else
    echo "第 2 路跳过：记录里既无上一成功镜像 digest、也无可用 prevSha" >&2
  fi
fi

# ---- 第 3 路：用备份里的旧静态服务快照重新拉起 cors-server.py ----
# 快照按新到旧找：先看本次备份目录，不可用就往更早备份里找最近一份可用
# 静态快照（最新备份的空快照不得直接判该路不可用）；没有任何备份里有可用
# 快照时才判该路不可用。
SNAPSHOT_FILE="$(find_usable_snapshot "$BACKUP_DIR" || true)"
if [ -n "$SNAPSHOT_FILE" ]; then
  echo "== 回滚第 3 路：按快照恢复旧静态服务（$SNAPSHOT_FILE）=="
  # 快照是 backup.sh 写的本机文件；只取其中约定的字段。先给默认值，防快照
  # 缺字段时 set -u 报未绑定变量；损坏时不 abort 整个回滚（set -e 下
  # source 失败会直接退出），而是记为该路不可用。
  SNAPSHOT_TIME="unknown"; SNAPSHOT_PORT="unknown"; SNAPSHOT_PROBE="unknown"
  SNAPSHOT_PID="unknown"; SNAPSHOT_KIND="unknown"; SNAPSHOT_CMDLINE="unknown"; SNAPSHOT_CWD="unknown"
  SNAPSHOT_ARGV=()
  SNAPSHOT_OK=1
  # shellcheck disable=SC1090
  source "$SNAPSHOT_FILE" 2>/dev/null || SNAPSHOT_OK=0
  if [ "$SNAPSHOT_OK" = 0 ]; then
    echo "第 3 路失败：快照文件损坏（无法解析），无法拉起旧静态服务" >&2
  elif [ "$SNAPSHOT_KIND" = "docker" ]; then
    echo "第 3 路跳过：快照显示备份时监听者是 docker 容器（docker-proxy），不是静态服务" >&2
  elif [ "${#SNAPSHOT_ARGV[@]}" -eq 0 ] || [ -z "${SNAPSHOT_ARGV[0]:-}" ]; then
    echo "第 3 路失败：快照无可用启动命令（argv 为空；备份时可能拿不到 /proc/<pid>/cmdline），无法拉起旧静态服务" >&2
  else
    STATIC_CWD="$SNAPSHOT_CWD"
    if [ "$STATIC_CWD" = "unknown" ] || [ ! -d "$STATIC_CWD" ]; then
      echo "注意：快照工作目录不可用（$STATIC_CWD），改用恢复后的 $GUI_DIST_DIR"
      STATIC_CWD="$GUI_DIST_DIR"
    fi
    stop_current_container
    # 先停掉快照记录的旧静态服务进程：pid 对得上且命令行与快照一致才 kill；
    # 对不上就不杀，往下走端口核对。
    if [ "$SNAPSHOT_PID" != "unknown" ] && [[ "$SNAPSHOT_PID" =~ ^[0-9]+$ ]] && kill -0 "$SNAPSHOT_PID" 2>/dev/null; then
      CUR_CMD="$(ps -o args= -p "$SNAPSHOT_PID" 2>/dev/null || true)"
      if [ "$CUR_CMD" = "$SNAPSHOT_CMDLINE" ]; then
        echo "停掉快照记录的旧静态服务进程（pid $SNAPSHOT_PID）"
        kill "$SNAPSHOT_PID" 2>/dev/null || true
        sleep 1
      fi
    fi
    # 端口仍被占时只杀核对得上的监听者：取 pid + cmdline，与快照比对一致
    # 且 kind 为 static 才 kill 该确切 pid；识别不出或对不上就停下，什么
    # 都不杀、不清端口。绝不用无差别清端口。
    PORT_PROBE="$(probe_port)"
    if [ "${PORT_PROBE%% *}" = "listening" ]; then
      LISTENER_PID="$(printf '%s' "$PORT_PROBE" | awk '{print $3}')"
      LISTENER_CLEARED=0
      if [ -n "$LISTENER_PID" ] && [ "$LISTENER_PID" != "unknown" ] && [[ "$LISTENER_PID" =~ ^[0-9]+$ ]]; then
        LISTENER_CMD="$(ps -o args= -p "$LISTENER_PID" 2>/dev/null || true)"
        if [ -n "$LISTENER_CMD" ] && [ "$LISTENER_CMD" = "$SNAPSHOT_CMDLINE" ] && [ "$SNAPSHOT_KIND" = "static" ]; then
          echo "停掉与快照一致的旧监听者（pid $LISTENER_PID）"
          kill "$LISTENER_PID" 2>/dev/null || true
          sleep 1
          LISTENER_CLEARED=1
        fi
      fi
      if [ "$LISTENER_CLEARED" = 0 ]; then
        echo "第 3 路失败：端口 $HOST_PORT 仍被占（$PORT_PROBE），监听者与快照对不上（或识别不出），按纪律不杀任何进程" >&2
        write_record failed "static-snapshot" '{"error":"port occupied by unidentified listener; refused to kill"}'
        exit 1
      fi
      PORT_PROBE="$(probe_port)"
      if [ "${PORT_PROBE%% *}" = "listening" ]; then
        echo "第 3 路失败：端口 $HOST_PORT 在停掉核对过的监听者后仍被占（$PORT_PROBE）" >&2
        write_record failed "static-snapshot" '{"error":"port still occupied after stopping matched listener"}'
        exit 1
      fi
    fi
    echo "按快照拉起旧静态服务：cd $STATIC_CWD && ${SNAPSHOT_ARGV[*]}"
    rm -f /tmp/kc-host-static.pid
    # 注意：nohup 必须单独后台化（分号分隔），$! 才是 python 本身的 pid；
    # 写成 (cd ... && nohup ... & echo $!) 时 & 会把整个 && 链后台化，$!
    # 拿到的是立刻退出的子 shell pid，失败清理与测试清理都杀不到真进程。
    (cd "$STATIC_CWD" || exit 1; nohup "${SNAPSHOT_ARGV[@]}" >/tmp/kc-host-static.log 2>&1 < /dev/null 9>&- & echo $! > /tmp/kc-host-static.pid) || true
    STATIC_PID="$(cat /tmp/kc-host-static.pid 2>/dev/null || echo unknown)"
    echo "旧静态服务已拉起（pid $STATIC_PID），日志 /tmp/kc-host-static.log"
    if verify_static_health; then
      echo "ROLLBACK-OK: 旧静态服务已恢复（/bridge-host.html 200，pid $STATIC_PID）"
      write_record ok "static-snapshot" "{\"pid\":$(json_escape_str "$STATIC_PID"),\"cmdline\":$(json_escape_str "$SNAPSHOT_CMDLINE")}"
      exit 0
    fi
    echo "第 3 路失败：旧静态服务拉起后 /bridge-host.html 未 200" >&2
    # 只杀核对得上的进程（命令行与快照一致），不杀错 pid。
    if [ "$STATIC_PID" != "unknown" ] && [[ "$STATIC_PID" =~ ^[0-9]+$ ]] \
        && [ "$(ps -o args= -p "$STATIC_PID" 2>/dev/null || true)" = "$SNAPSHOT_CMDLINE" ]; then
      kill "$STATIC_PID" 2>/dev/null || true
    fi
  fi
else
  echo "第 3 路跳过：没有任何备份里有可用静态快照（本次备份与更早备份的快照均为空、非 static 或无 argv；可能是备份时 8602 上没跑静态服务）" >&2
fi

echo "ROLLBACK-FAILED: 三路恢复均不可用——无旧容器、无可用部署记录、无可用静态服务快照；gui-dist 文件已恢复，容器/服务须人工处理" >&2
write_record failed "none" '{"error":"no prev container, no usable deploy record, no usable static snapshot"}'
exit 1
