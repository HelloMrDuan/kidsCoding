#!/usr/bin/env bash
# deploy-scripts.test.sh — SYS-125 部署脚本桩测试（无 docker 可跑）。
# 用 PATH 前置桩 docker/curl/ss/fuser/ps 模拟机器侧状态，覆盖 deploy.sh /
# rollback.sh / backup.sh / status.sh 的硬化行为（第一轮第 3、4、6 项；
# 第三轮：记录先写后删、RepoDigest 归一化、NO-OP 四项、首次迁移恢复、
# 误清理防护、部署脚本回归测试接线见 scratch-host.yml）。
# 真实工具：node、python3、flock、curl（静态服务复活测试里经
# CURL_PASSTHROUGH=1 直通真实 curl）。
#
# 用法：bash deploy-scripts.test.sh
# 退出码：0 全部通过；1 有失败。临时目录留在 /tmp/kc-deploy-test.* 供复查。
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REAL_CURL="$(command -v curl)"
REAL_NODE="$(command -v node)"
REAL_PYTHON3="$(command -v python3)"
TEST_ROOT="$(mktemp -d /tmp/kc-deploy-test.XXXXXX)"
STUB_BIN="$TEST_ROOT/stub-bin"
mkdir -p "$STUB_BIN"
export PATH="$STUB_BIN:$PATH"
export REAL_CURL REAL_NODE REAL_PYTHON3

SHA_A="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
SHA_B="bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
SHA_C="cccccccccccccccccccccccccccccccccccccccc"
IMAGE="ghcr.io/hellomrduan/kidscoding-scratch-host"
PARENT_ORIGIN="https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech"
# Docker 真实 RepoDigest 格式：完整引用 $IMAGE@sha256:<64 位 hex>，或裸
# sha256:<64 位 hex>。用例 7/12 及新增的 digest 用例用真实格式。
HEX64_A="$(printf 'a%.0s' $(seq 1 64))"
HEX64_B="$(printf 'b%.0s' $(seq 1 64))"
DIGEST_OLD_FULL="$IMAGE@sha256:$HEX64_A"
DIGEST_OLD_BARE="sha256:$HEX64_A"
DIGEST_NEW_FULL="$IMAGE@sha256:$HEX64_B"

PASS_COUNT=0
FAIL_COUNT=0
FAILED_TESTS=()

t_ok()   { PASS_COUNT=$((PASS_COUNT + 1)); echo "  PASS: $1"; }
t_fail() { FAIL_COUNT=$((FAIL_COUNT + 1)); echo "  FAIL: $1"; }

assert_contains() { # $1=文件 $2=定串 $3=说明
  if [ -f "$1" ] && grep -Fq "$2" "$1"; then t_ok "$3"; else t_fail "$3（$1 里找不到：$2）"; fi
}
assert_not_contains() { # $1=文件 $2=定串 $3=说明
  if [ -f "$1" ] && grep -Fq "$2" "$1"; then t_fail "$3（$1 里不应有：$2）"; else t_ok "$3"; fi
}
assert_file_exists() { # $1=文件 $2=说明
  if [ -e "$1" ]; then t_ok "$2"; else t_fail "$2（不存在：$1）"; fi
}
assert_file_absent() { # $1=文件/glob $2=说明
  if ls "$1" >/dev/null 2>&1; then t_fail "$2（不应存在：$1）"; else t_ok "$2"; fi
}
assert_eq() { # $1=实际 $2=期望 $3=说明
  if [ "$1" = "$2" ]; then t_ok "$3"; else t_fail "$3（实际=$1，期望=$2）"; fi
}

# ---------------- 桩 ----------------

write_stub_docker() {
  cat > "$STUB_BIN/docker" <<'STUB_EOF'
#!/usr/bin/env bash
# stub docker：状态在 $DOCKER_STATE（containers/images/docker.log/run.log）。
set -uo pipefail
S="${DOCKER_STATE:?no DOCKER_STATE}"
mkdir -p "$S"
echo "docker $*" >> "$S/docker.log"
containers="$S/containers"; images="$S/images"
touch "$containers" "$images"

lookup_container() { awk -F'|' -v n="$1" '$1==n{print; exit}' "$containers" 2>/dev/null || true; }
lookup_image() { # 按 ref（字段1）或 id（字段2）精确匹配
  awk -F'|' -v k="$1" '$1==k || $2==k {print; exit}' "$images" 2>/dev/null || true
}
update_container() { # name status ref id
  grep -v -F "$1|" "$containers" > "$containers.tmp" 2>/dev/null || true
  printf '%s|%s|%s|%s\n' "$1" "$2" "$3" "$4" >> "$containers.tmp"
  mv "$containers.tmp" "$containers"
}
delete_container() {
  grep -v -F "$1|" "$containers" > "$containers.tmp" 2>/dev/null || true
  mv "$containers.tmp" "$containers"
}

cmd="${1:-}"; shift || true
case "$cmd" in
  ps)
    all=0
    for a in "$@"; do [ "$a" = "-a" ] && all=1; done
    if [ "$all" = 1 ]; then cut -d'|' -f1 "$containers" 2>/dev/null || true
    else awk -F'|' '$2=="running"{print $1}' "$containers" 2>/dev/null || true; fi
    exit 0 ;;
  inspect)
    fmt=""; ref=""
    while [ $# -gt 0 ]; do
      case "$1" in -f) fmt="$2"; shift 2 ;; *) ref="$1"; shift ;; esac
    done
    line="$(lookup_container "$ref")"
    if [ -n "$line" ]; then
      IFS='|' read -r _cname cstatus cref cid <<< "$line"
      img="$(lookup_image "$cref")"
      crepo=""; [ -n "$img" ] && crepo="$(printf '%s' "$img" | cut -d'|' -f3)"
      if [ -z "$fmt" ]; then exit 0; fi
      if [ -n "$(printf '%s' "$fmt" | grep -F 'RepoDigests' || true)" ]; then
        [ -n "$crepo" ] || exit 1
        printf '%s\n' "$crepo"; exit 0
      fi
      out="$fmt"
      out="${out//"{{.Config.Image}}"/$cref}"
      out="${out//"{{.Image}}"/$cid}"
      out="${out//"{{.State.Status}}"/$cstatus}"
      out="${out//"{{.State.StartedAt}}"/2026-01-01T00:00:00Z}"
      out="${out//"{{.Id}}"/$cid}"
      printf '%s\n' "$out"; exit 0
    fi
    img="$(lookup_image "$ref")"
    if [ -n "$img" ]; then
      IFS='|' read -r iref iid irepo <<< "$img"
      if [ -z "$fmt" ]; then exit 0; fi
      if [ -n "$(printf '%s' "$fmt" | grep -F 'RepoDigests' || true)" ]; then
        [ -n "$irepo" ] || exit 1
        printf '%s\n' "$irepo"; exit 0
      fi
      out="$fmt"
      out="${out//"{{.Config.Image}}"/$iref}"
      out="${out//"{{.Image}}"/$iid}"
      out="${out//"{{.Id}}"/$iid}"
      out="${out//"{{index .RepoDigests 0}}"/$irepo}"
      printf '%s\n' "$out"; exit 0
    fi
    exit 1 ;;
  pull)
    [ "${DOCKER_PULL_FAIL:-0}" = "1" ] && { echo "stub docker: pull 失败（DOCKER_PULL_FAIL）" >&2; exit 1; }
    ref="$1"
    if [ -z "$(lookup_image "$ref")" ]; then
      id="${PULL_IMAGE_ID:-sha256:img-$(printf '%s' "$ref" | md5sum | cut -c1-12)}"
      repo="${PULL_REPO_DIGEST:-sha256:digest-$(printf '%s' "$ref" | md5sum | cut -c1-12)}"
      printf '%s|%s|%s\n' "$ref" "$id" "$repo" >> "$images"
    fi
    echo "stub docker: pulled $ref"; exit 0 ;;
  stop)
    line="$(lookup_container "$1")"
    [ -n "$line" ] || exit 1
    IFS='|' read -r n _s r i <<< "$line"
    update_container "$n" "exited" "$r" "$i"; exit 0 ;;
  start)
    [ "${DOCKER_START_FAIL:-0}" = "1" ] && { echo "stub docker: start 失败（DOCKER_START_FAIL）" >&2; exit 1; }
    line="$(lookup_container "$1")"
    [ -n "$line" ] || exit 1
    IFS='|' read -r n _s r i <<< "$line"
    update_container "$n" "running" "$r" "$i"
    # 旧容器起回后，桩 curl /version.json 改报旧镜像的 tag SHA。
    ssha="$(printf '%s' "$r" | grep -o ':[0-9a-f]\{40\}$' | tr -d ':' || true)"
    if [ -n "$ssha" ]; then printf '%s' "$ssha" > "$S/version-sha"; else rm -f "$S/version-sha"; fi
    exit 0 ;;
  rename)
    line="$(lookup_container "$1")"
    [ -n "$line" ] || exit 1
    IFS='|' read -r _n s r i <<< "$line"
    delete_container "$1"
    update_container "$2" "$s" "$r" "$i"; exit 0 ;;
  rm)
    line="$(lookup_container "$1")"
    [ -n "$line" ] || exit 1
    delete_container "$1"; exit 0 ;;
  run)
    [ "${DOCKER_RUN_FAIL:-0}" = "1" ] && { echo "stub docker: run 失败（DOCKER_RUN_FAIL）" >&2; exit 1; }
    echo "docker run $*" >> "$S/run.log"
    name=""; ref=""
    prev=""
    for a in "$@"; do
      [ "$prev" = "--name" ] && name="$a"
      prev="$a"
    done
    ref="${@: -1}"
    img="$(lookup_image "$ref")"
    iid="sha256:img-unknown"
    [ -n "$img" ] && iid="$(printf '%s' "$img" | cut -d'|' -f2)"
    update_container "$name" "running" "$ref" "$iid"
    # 桩 curl /version.json 按此 marker 切换返回内容（新容器起来后报新镜像
    # 的 tag SHA；digest 引用无 tag SHA 时清掉 marker）。只改测试桩。
    rsha="$(printf '%s' "$ref" | grep -o ':[0-9a-f]\{40\}$' | tr -d ':' || true)"
    if [ -n "$rsha" ]; then printf '%s' "$rsha" > "$S/version-sha"; else rm -f "$S/version-sha"; fi
    # 记录写失败用例：把记录目录换成一个普通文件，让后续 write_record 落
    # 不下（root 下 chmod 只读拦不住写；只改测试桩）。
    if [ "${DOCKER_RUN_BREAK_RECORDS:-0}" = "1" ] && [ -n "${RECORDS_RO_DIR:-}" ]; then
      rm -rf "$RECORDS_RO_DIR" && printf 'blocked-by-stub' > "$RECORDS_RO_DIR"
    fi
    echo "stub-container-id-$name"; exit 0 ;;
  *) echo "stub docker: 未实现命令 $cmd" >&2; exit 1 ;;
esac
STUB_EOF
  chmod +x "$STUB_BIN/docker"
}

write_stub_curl() {
  cat > "$STUB_BIN/curl" <<'STUB_EOF'
#!/usr/bin/env bash
# stub curl：按 URL 路由；CURL_PASSTHROUGH=1 时直通真实 curl。
set -uo pipefail
if [ "${CURL_PASSTHROUGH:-0}" = "1" ]; then exec "$REAL_CURL" "$@"; fi
url=""; want_code=0; want_headers=0
for a in "$@"; do
  case "$a" in
    http://*|https://*) url="$a" ;;
    '%{http_code}') want_code=1 ;;
    -D) want_headers=1 ;;
  esac
done
case "$url" in
  */api/health)
    [ "$want_code" = 1 ] && { echo 200; exit 0; }
    printf '{"sha":"%s"}\n' "${WEB_SHA:-unknown}"; exit 0 ;;
  */health)
    if [ "$want_code" = 1 ]; then
      # CURL_HEALTH_FAIL_FIRST=N：前 N 次 /health 探查返回 CURL_HEALTH_CODE，
      # 之后返回 200（NO-OP 用例 iii：NO-OP 检查时不通、部署后冒烟时通）。
      if [ -n "${CURL_HEALTH_FAIL_FIRST:-}" ] && [ -n "${CURL_HEALTH_STATE:-}" ]; then
        n="$(cat "$CURL_HEALTH_STATE" 2>/dev/null || echo 0)"
        n=$((n + 1)); printf '%s' "$n" > "$CURL_HEALTH_STATE"
        if [ "$n" -le "$CURL_HEALTH_FAIL_FIRST" ]; then echo "${CURL_HEALTH_CODE:-500}"; exit 0; fi
        echo 200; exit 0
      fi
      echo "${CURL_HEALTH_CODE:-200}"; exit 0
    fi
    echo ok; exit 0 ;;
  */version.json)
    # 注意：不要写 ${CURL_VERSION_JSON:-{...json...}} 这种嵌套默认值——bash
    # 会把 JSON 的 } 当作展开结束符，多出一个字面 }，导致 JSON 非法。
    # 显式 CURL_VERSION_JSON 优先（旧用例用它固定返回同一份 JSON）；否则
    # 按桩 docker 最近一次 run/start 的镜像 tag SHA 返回（version-sha
    # marker），再否则用 CURL_VERSION_SHA。
    if [ -n "${CURL_VERSION_JSON:-}" ]; then printf '%s\n' "$CURL_VERSION_JSON"
    elif [ -n "${DOCKER_STATE:-}" ] && [ -f "$DOCKER_STATE/version-sha" ]; then
      printf '{"repoSha":"%s","starterPresent":true}\n' "$(cat "$DOCKER_STATE/version-sha")"
    else printf '{"repoSha":"%s","starterPresent":true}\n' "${CURL_VERSION_SHA:-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa}"; fi
    exit 0 ;;
  */bridge-host.html)
    if [ "$want_headers" = 1 ]; then
      printf 'HTTP/1.1 200 OK\r\naccess-control-allow-origin: *\r\ncontent-type: text/html\r\n\r\n'
      exit 0
    fi
    [ "$want_code" = 1 ] && { echo 200; exit 0; }
    echo "<html>bridge</html>"; exit 0 ;;
  */config.js)
    printf '%s\n' "${CURL_CONFIG_JS:-// parent: ${PARENT_ORIGIN:-}}"
    exit 0 ;;
  */dance-show-starter.sb3)
    [ "$want_code" = 1 ] && { echo 200; exit 0; }
    echo "fake-sb3-bytes"; exit 0 ;;
  */)
    [ "$want_code" = 1 ] && { echo "${CURL_ROOT_CODE:-000}"; exit 0; }
    exit 0 ;;
  *) [ "$want_code" = 1 ] && { echo 404; exit 0; }; exit 0 ;;
esac
STUB_EOF
  chmod +x "$STUB_BIN/curl"
}

write_stub_ss() {
  cat > "$STUB_BIN/ss" <<'STUB_EOF'
#!/usr/bin/env bash
# stub ss：SS_LISTENING=1 时报指定端口有监听（带 pid，供快照/占用检查用）。
if [ "${SS_LISTENING:-0}" = "1" ]; then
  printf 'LISTEN 0 4096 0.0.0.0:%s 0.0.0.0:* users:(("python3",pid=%s,fd=3))\n' \
    "${SS_PORT:-8602}" "${SS_PID:-1234}"
fi
exit 0
STUB_EOF
  chmod +x "$STUB_BIN/ss"
}

write_stub_fuser() {
  cat > "$STUB_BIN/fuser" <<'STUB_EOF'
#!/usr/bin/env bash
# stub fuser：FUSER_PID 设置时报该 pid，否则报无占用。
if [ -n "${FUSER_PID:-}" ]; then echo "$FUSER_PID"; fi
exit 0
STUB_EOF
  chmod +x "$STUB_BIN/fuser"
}

write_stub_ps() {
  cat > "$STUB_BIN/ps" <<'STUB_EOF'
#!/usr/bin/env bash
# stub ps：只处理 ps -o args= -p PID，返回 $PS_CMDLINE。
pid=""; prev=""
for a in "$@"; do [ "$prev" = "-p" ] && pid="$a"; prev="$a"; done
if [ -n "$pid" ] && [ -n "${PS_CMDLINE:-}" ]; then printf '%s\n' "$PS_CMDLINE"; exit 0; fi
exit 1
STUB_EOF
  chmod +x "$STUB_BIN/ps"
}

# ---------------- 用例公共准备 ----------------

CASE_N=0
fresh_case() { # $1=端口 -> 设 CASE_DIR/BACKUP_ROOT/GUI_DIST_DIR/RECORDS/DOCKER_STATE
  CASE_N=$((CASE_N + 1))
  CASE_DIR="$TEST_ROOT/case-$CASE_N"
  BACKUP_ROOT="$CASE_DIR/backup-root"
  GUI_DIST_DIR="$CASE_DIR/gui-dist"
  RECORDS="$BACKUP_ROOT/deploy-records"
  DOCKER_STATE="$CASE_DIR/docker-state"
  mkdir -p "$BACKUP_ROOT" "$GUI_DIST_DIR" "$DOCKER_STATE"
  export BACKUP_ROOT GUI_DIST_DIR DEPLOY_RECORDS_DIR="$RECORDS" DOCKER_STATE
  export HOST_PORT="$1" IMAGE PARENT_ORIGIN
  export WEB_HEALTH_URL="http://web.invalid/api/health" WEB_SHA="$SHA_C"
  export STARTER_FILE="$CASE_DIR/starter.sb3"
  printf 'fake-starter-bytes' > "$STARTER_FILE"
  # 清掉上个用例的桩行为开关
  unset DOCKER_RUN_FAIL DOCKER_START_FAIL DOCKER_PULL_FAIL SS_LISTENING SS_PORT SS_PID
  unset FUSER_PID PS_CMDLINE CURL_HEALTH_CODE CURL_ROOT_CODE CURL_VERSION_JSON
  unset CURL_VERSION_SHA CURL_CONFIG_JS CURL_PASSTHROUGH PULL_IMAGE_ID PULL_REPO_DIGEST
  unset DOCKER_RUN_BREAK_RECORDS RECORDS_RO_DIR CURL_HEALTH_FAIL_FIRST
  export CURL_HEALTH_STATE="$CASE_DIR/health-count"
}

make_gui_dist() { # $1=目录：可备份的 live gui-dist
  mkdir -p "$1"
  printf '<html><head><script src="bridge.js"></script></head></html>\n' > "$1/bridge-host.html"
  printf '// bridge\n' > "$1/bridge.js"
  printf 'fake-starter-bytes' > "$1/dance-show-starter.sb3"
}

seed_container() { # $1=name $2=status $3=image_ref $4=image_id
  printf '%s|%s|%s|%s\n' "$1" "$2" "$3" "$4" >> "$DOCKER_STATE/containers"
}
seed_image() { # $1=ref $2=id $3=repodigest
  printf '%s|%s|%s\n' "$1" "$2" "$3" >> "$DOCKER_STATE/images"
}
container_names() { cut -d'|' -f1 "$DOCKER_STATE/containers" 2>/dev/null | tr '\n' ' '; }
container_status() { # $1=name -> status 或 MISSING
  grep -F "$1|" "$DOCKER_STATE/containers" 2>/dev/null | cut -d'|' -f2 | head -1 || true
}

run_test() { # $1=名 $2=函数
  echo "== $1 =="
  "$2"
  echo ""
}

write_stub_docker
write_stub_curl
write_stub_ss
write_stub_fuser
write_stub_ps

# ---------------- 用例 ----------------

test_bash_n() {
  for s in deploy.sh rollback.sh backup.sh status.sh; do
    if bash -n "$SCRIPT_DIR/$s" 2>"$TEST_ROOT/bash-n-$s.err"; then t_ok "bash -n $s 通过"
    else t_fail "bash -n $s 失败：$(cat "$TEST_ROOT/bash-n-$s.err")"; fi
  done
}

# 用例 2：docker run 在停旧容器后失败 → 旧容器被重启＋回滚记录已写
test_docker_run_fails_rolls_back() {
  fresh_case 18061
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_A" "sha256:img-old"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "sha256:digest-old"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "sha256:digest-new"
  export DOCKER_RUN_FAIL=1
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_A\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "1" "docker run 失败后 deploy.sh 退出码 1"
  assert_eq "$(container_status scratch-host)" "running" "旧容器已重启回 scratch-host"
  if grep -Fq "scratch-host-prev|" "$DOCKER_STATE/containers"; then t_fail "scratch-host-prev 不应残留"; else t_ok "scratch-host-prev 不应残留"; fi
  assert_contains "$CASE_DIR/out.txt" "回滚校验通过" "输出含回滚校验通过"
  rec="$(ls "$RECORDS"/rollback-*.json 2>/dev/null | head -1 || true)"
  assert_file_exists "$rec" "回滚记录已写"
  [ -n "$rec" ] && assert_contains "$rec" '"status":"failed"' "回滚记录 status=failed"
  [ -n "$rec" ] && assert_contains "$rec" '"rollback":"ok"' "回滚记录 rollback=ok"
}

# 用例 3：/version.json 解析失败 → 走回滚（不直接退出）
# 桩对新旧容器都返回同一份坏 JSON，所以回滚校验只能部分通过（/health 200，
# repoSha 未核对），如实报 partial、退出码 1。
test_json_parse_failure_rolls_back() {
  fresh_case 18062
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_A" "sha256:img-old"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "sha256:digest-old"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "sha256:digest-new"
  export CURL_VERSION_JSON='this is not json{'
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "1" "JSON 解析失败后 deploy.sh 退出码 1（回滚部分通过）"
  assert_eq "$(container_status scratch-host)" "running" "旧容器已重启回 scratch-host（未被丢下）"
  if grep -Fq "scratch-host-prev|" "$DOCKER_STATE/containers"; then t_fail "scratch-host-prev 不应残留"; else t_ok "scratch-host-prev 不应残留"; fi
  assert_contains "$CASE_DIR/out.txt" "/version.json 解析失败" "输出含解析失败原因"
  assert_contains "$CASE_DIR/out.txt" "回滚部分通过" "回滚校验如实报部分通过（坏 JSON 下不谎称 OK）"
  rec="$(ls "$RECORDS"/rollback-*.json 2>/dev/null | head -1 || true)"
  assert_file_exists "$rec" "回滚记录已写"
  [ -n "$rec" ] && assert_contains "$rec" '"rollback":"partial"' "回滚记录 rollback=partial"
}

# 用例 4：端口被无 /health 的旧静态服务占用 → 干净 abort，什么都没动
test_port_occupied_clean_abort() {
  fresh_case 18063
  make_gui_dist "$GUI_DIST_DIR"
  export SS_LISTENING=1 SS_PORT=18063
  export CURL_HEALTH_CODE=000   # 旧 cors-server.py 没有 /health：旧探法会漏判
  export CURL_ROOT_CODE=200
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  [ "$rc" != "0" ] && t_ok "占用时 deploy.sh 非零退出（rc=$rc）" || t_fail "占用时 deploy.sh 不应退出 0"
  assert_contains "$CASE_DIR/out.txt" "已被非 docker 进程占用" "输出明说端口被非 docker 进程占用"
  assert_contains "$CASE_DIR/out.txt" "未动任何东西" "输出明说本次未动任何东西"
  assert_file_absent "$BACKUP_ROOT/gui-dist-backup-*" "未创建备份目录"
  assert_file_absent "$RECORDS/*.json" "未写任何部署记录"
  if [ -f "$DOCKER_STATE/docker.log" ] && grep -Eq 'docker (pull|stop|rename|run|rm)' "$DOCKER_STATE/docker.log"; then
    t_fail "docker 不应有任何变更操作"
  else t_ok "docker 不应有任何变更操作"; fi
}

# 用例 5a：四项全满足 → NO-OP（NO-OP 新规则要求 /version.json repoSha
# 等于目标 SHA，桩须报目标 SHA_B，不能再用默认的 SHA_A）
test_noop_same_digest() {
  fresh_case 18064
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_B" "sha256:img-new"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "$DIGEST_NEW_FULL"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_B\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "四项全满足则退出 0"
  assert_contains "$CASE_DIR/out.txt" "NO-OP" "输出含 NO-OP"
  assert_contains "$CASE_DIR/out.txt" "四项全部满足" "输出明说四项全部满足"
  assert_contains "$CASE_DIR/out.txt" "(a) 镜像一致" "NO-OP 检查逐项输出 (a) 镜像一致"
  assert_contains "$CASE_DIR/out.txt" "(b) 容器正在运行" "NO-OP 检查逐项输出 (b) 容器正在运行"
  assert_contains "$CASE_DIR/out.txt" "(c) 健康检查通过" "NO-OP 检查逐项输出 (c) 健康检查通过"
  assert_contains "$CASE_DIR/out.txt" "(d) 线上版本正确" "NO-OP 检查逐项输出 (d) 线上版本正确"
  if [ -f "$DOCKER_STATE/docker.log" ] && grep -Fq "docker run" "$DOCKER_STATE/docker.log"; then
    t_fail "NO-OP 时不应 docker run"
  else t_ok "NO-OP 时不应 docker run"; fi
  assert_file_absent "$BACKUP_ROOT/gui-dist-backup-*" "NO-OP 时不备份"
}

# 用例 5b：digest 不同（同标签）→ 部署；CORS 头带 CRLF 也须通过
test_deploy_digest_differs_same_tag() {
  fresh_case 18065
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_B" "sha256:img-old"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "sha256:digest-new"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_B\",\"starterPresent\":true}"
  export CURL_CONFIG_JS="// parent: $PARENT_ORIGIN"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "digest 不同（同标签）时部署成功退出 0"
  assert_contains "$CASE_DIR/out.txt" "DEPLOYED" "输出含 DEPLOYED"
  assert_contains "$CASE_DIR/out.txt" "不 NO-OP" "输出明说不 NO-OP"
  assert_contains "$CASE_DIR/out.txt" "镜像不一致" "输出明说镜像不一致才部署"
  if grep -Fq "scratch-host-prev|" "$DOCKER_STATE/containers"; then t_fail "旧容器应已被删"; else t_ok "旧容器应已被删"; fi
  assert_eq "$(container_status scratch-host)" "running" "新容器在运行"
  rec="$(ls "$RECORDS"/deploy-*.json 2>/dev/null | head -1 || true)"
  assert_file_exists "$rec" "部署记录已写"
  [ -n "$rec" ] && assert_contains "$rec" '"prevImageId":"sha256:img-old"' "部署记录含上一成功镜像 imageId"
  [ -n "$rec" ] && assert_contains "$rec" '"imageDigest":"sha256:digest-new"' "部署记录含目标镜像 digest"
}

# 用例 6：互斥锁被占 → 第二次快速失败，不动 docker
test_lock_contention_fails_fast() {
  fresh_case 18066
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_A" "sha256:img-old"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "sha256:digest-old"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "sha256:digest-new"
  mkdir -p "$RECORDS"
  LOCKFILE="$RECORDS/scratch-host-deploy.lock"
  flock "$LOCKFILE" sleep 30 &
  HOLDER_PID=$!
  sleep 1
  start_s="$(date +%s)"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  end_s="$(date +%s)"
  kill "$HOLDER_PID" 2>/dev/null || true
  wait "$HOLDER_PID" 2>/dev/null || true
  [ "$rc" != "0" ] && t_ok "锁被占时 deploy.sh 非零退出（rc=$rc）" || t_fail "锁被占时 deploy.sh 不应退出 0"
  assert_contains "$CASE_DIR/out.txt" "另一部署/回滚正在进行" "输出明说另一部署/回滚正在进行"
  assert_contains "$CASE_DIR/out.txt" "不得盲目破锁" "输出明说不得盲目破锁"
  if [ $((end_s - start_s)) -le 5 ]; then t_ok "锁被占时快速失败（$((end_s - start_s))s 内）"; else t_fail "锁被占时应快速失败，实际 $((end_s - start_s))s"; fi
  if [ -f "$DOCKER_STATE/docker.log" ] && grep -Eq 'docker (pull|stop|rename|run|rm)' "$DOCKER_STATE/docker.log"; then
    t_fail "锁被占时 docker 不应有任何变更操作"
  else t_ok "锁被占时 docker 不应有任何变更操作"; fi
}

# 用例 7：无旧容器但有上一成功记录 → 用记录里的 digest 重新 run 上一成功镜像
test_rollback_rerun_prev_image() {
  fresh_case 18067
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT" "$RECORDS"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  printf '{"time":"2026-01-01T00:00:00Z","kind":"deploy","status":"ok","hostSha":"%s","prevSha":"%s","webSha":"%s","imageDigest":"%s","imageId":"sha256:img-new","prevImageDigest":"%s","prevImageId":"sha256:img-old","detail":{}}\n' \
    "$SHA_B" "$SHA_A" "$SHA_C" "$DIGEST_NEW_FULL" "$DIGEST_OLD_FULL" > "$RECORDS/deploy-2026-01-01T00:00:00Z-$SHA_B.json"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "$DIGEST_OLD_FULL"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_A\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "按记录重起上一成功镜像后退出 0"
  assert_contains "$CASE_DIR/out.txt" "ROLLBACK-OK" "输出含 ROLLBACK-OK"
  assert_contains "$CASE_DIR/out.txt" "上一成功镜像" "输出明说用了上一成功镜像"
  if [ -f "$DOCKER_STATE/run.log" ] && grep -Fq "$DIGEST_OLD_FULL" "$DOCKER_STATE/run.log" && ! grep -Fq "$IMAGE@$IMAGE@" "$DOCKER_STATE/run.log"; then
    t_ok "docker run 用的是记录里的完整 RepoDigest 引用（$DIGEST_OLD_FULL），无双份镜像名"
  else t_fail "docker run 应该原样用记录里的完整 RepoDigest 引用（$DIGEST_OLD_FULL），无双份镜像名"; fi
  assert_eq "$(container_status scratch-host)" "running" "重起的容器在运行"
}

# 用例 8：有旧静态服务快照 → rollback 拉起旧服务并验 200（真实 python 服务）
test_rollback_restart_static_service() {
  fresh_case 18068
  rm -f /tmp/kc-host-static.pid /tmp/kc-host-static.log
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  BDIR="$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  cat > "$BDIR/host-service-snapshot.sh" <<SNAP_EOF
SNAPSHOT_TIME="2026-01-01T00:00:00Z"
SNAPSHOT_PORT=18068
SNAPSHOT_PROBE="ss"
SNAPSHOT_PID="unknown"
SNAPSHOT_KIND="static"
SNAPSHOT_CMDLINE="python3 -m http.server 18068"
SNAPSHOT_CWD="$GUI_DIST_DIR"
declare -a SNAPSHOT_ARGV=([0]="python3" [1]="-m" [2]="http.server" [3]="18068")
SNAP_EOF
  export CURL_PASSTHROUGH=1
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  STATIC_PID="$(cat /tmp/kc-host-static.pid 2>/dev/null || echo unknown)"
  assert_eq "$rc" "0" "按快照拉起旧静态服务后退出 0"
  assert_contains "$CASE_DIR/out.txt" "ROLLBACK-OK" "输出含 ROLLBACK-OK"
  assert_contains "$CASE_DIR/out.txt" "旧静态服务已恢复" "输出明说旧静态服务已恢复"
  if [ "$STATIC_PID" != "unknown" ] && "$REAL_CURL" -fsS -m 5 "http://127.0.0.1:18068/bridge-host.html" >/dev/null 2>&1; then
    t_ok "拉起的静态服务 /bridge-host.html 真实 200"
  else t_fail "拉起的静态服务 /bridge-host.html 应真实 200（pid=$STATIC_PID）"; fi
  if [ "$STATIC_PID" != "unknown" ] && [[ "$STATIC_PID" =~ ^[0-9]+$ ]]; then kill "$STATIC_PID" 2>/dev/null || true; fi
}

# 用例 9：backup.sh 写运行快照（静态服务 / docker-proxy 两路）
test_backup_writes_snapshot() {
  fresh_case 18069
  make_gui_dist "$GUI_DIST_DIR"
  export SS_LISTENING=1 SS_PORT=18069 SS_PID=4242
  export PS_CMDLINE="python3 cors-server.py"
  bash "$SCRIPT_DIR/backup.sh" "$BACKUP_ROOT/gui-dist-backup-20260101-000000" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "backup.sh 退出 0"
  assert_contains "$CASE_DIR/out.txt" "BACKUP-OK" "输出含 BACKUP-OK"
  SNAP="$BACKUP_ROOT/gui-dist-backup-20260101-000000/host-service-snapshot.sh"
  assert_file_exists "$SNAP" "快照文件已写进备份目录"
  assert_contains "$SNAP" "SNAPSHOT_PID=4242" "快照记了监听 pid 4242"
  assert_contains "$SNAP" "SNAPSHOT_KIND=static" "快照 kind=static（cors-server.py）"
  assert_contains "$SNAP" "cors-server.py" "快照记了命令行"
  assert_contains "$SNAP" "SNAPSHOT_CWD=unknown" "拿不到 cwd 时如实记 unknown（不编造）"
  # docker-proxy 路：监听者是容器代理，快照 kind 应为 docker
  export PS_CMDLINE="/usr/bin/docker-proxy -proto tcp -host-ip 0.0.0.0 -host-port 18069"
  bash "$SCRIPT_DIR/backup.sh" "$BACKUP_ROOT/gui-dist-backup-20260101-000001" > "$CASE_DIR/out2.txt" 2>&1; rc2=$?
  assert_eq "$rc2" "0" "backup.sh 第二次退出 0"
  SNAP2="$BACKUP_ROOT/gui-dist-backup-20260101-000001/host-service-snapshot.sh"
  assert_contains "$SNAP2" "SNAPSHOT_KIND=docker" "docker-proxy 监听者 kind=docker"
}

# 用例 10：rollback 第 1 路——旧容器存在 → 重启＋健康校验 → ROLLBACK-OK
test_rollback_prev_container() {
  fresh_case 18070
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_B" "sha256:img-new"
  seed_container "scratch-host-prev" "exited" "$IMAGE:$SHA_A" "sha256:img-old"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_A\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "旧容器恢复后退出 0"
  assert_contains "$CASE_DIR/out.txt" "ROLLBACK-OK" "输出含 ROLLBACK-OK"
  assert_contains "$CASE_DIR/out.txt" "旧容器已恢复" "输出明说旧容器已恢复"
  assert_eq "$(container_status scratch-host)" "running" "scratch-host 在运行"
  if grep -Fq "scratch-host-prev|" "$DOCKER_STATE/containers"; then t_fail "scratch-host-prev 应已改回原名"; else t_ok "scratch-host-prev 应已改回原名"; fi
  rec="$(ls "$RECORDS"/rollback-manual-*.json 2>/dev/null | head -1 || true)"
  assert_file_exists "$rec" "人工回滚记录已写"
}

# 用例 11：三路都不可用 → ROLLBACK-FAILED，明确报错不谎称恢复
test_rollback_nothing_available() {
  fresh_case 18071
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "1" "三路不可用时退出 1"
  assert_contains "$CASE_DIR/out.txt" "ROLLBACK-FAILED" "输出含 ROLLBACK-FAILED"
  assert_contains "$CASE_DIR/out.txt" "三路恢复均不可用" "输出明说三路恢复均不可用"
  assert_not_contains "$CASE_DIR/out.txt" "ROLLBACK-OK" "不得宣称 ROLLBACK-OK"
}

# 用例 12：旧容器起不来 → 不 abort，继续用记录重起上一成功镜像
test_rollback_start_fails_falls_through() {
  fresh_case 18072
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT" "$RECORDS"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_B" "sha256:img-new"
  seed_container "scratch-host-prev" "exited" "$IMAGE:$SHA_A" "sha256:img-old"
  printf '{"time":"2026-01-01T00:00:00Z","kind":"deploy","status":"ok","hostSha":"%s","prevSha":"%s","webSha":"%s","imageDigest":"%s","imageId":"sha256:img-new","prevImageDigest":"%s","prevImageId":"sha256:img-old","detail":{}}\n' \
    "$SHA_B" "$SHA_A" "$SHA_C" "$DIGEST_NEW_FULL" "$DIGEST_OLD_FULL" > "$RECORDS/deploy-2026-01-01T00:00:00Z-$SHA_B.json"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "$DIGEST_OLD_FULL"
  export DOCKER_START_FAIL=1
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_A\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "第 1 路失败、第 2 路成功后退出 0"
  assert_contains "$CASE_DIR/out.txt" "第 1 路失败" "输出明说第 1 路失败"
  assert_contains "$CASE_DIR/out.txt" "ROLLBACK-OK" "输出含 ROLLBACK-OK（第 2 路）"
  if [ -f "$DOCKER_STATE/run.log" ] && grep -Fq "$DIGEST_OLD_FULL" "$DOCKER_STATE/run.log" && ! grep -Fq "$IMAGE@$IMAGE@" "$DOCKER_STATE/run.log"; then
    t_ok "第 2 路 docker run 用了记录里的完整 RepoDigest 引用，无双份镜像名"
  else t_fail "第 2 路 docker run 应该原样用记录里的完整 RepoDigest 引用，无双份镜像名"; fi
}

# 用例 13：status.sh 用 digest 口径报 hostSha（tag 漂移时不误判）
test_status_digest_based() {
  fresh_case 18073
  seed_container "scratch-host" "running" "$IMAGE:$SHA_A" "sha256:img-old"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "sha256:digest-old"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_B\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/status.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "status.sh 退出 0"
  assert_contains "$CASE_DIR/out.txt" "imageId（容器镜像 ID）：sha256:img-old" "输出含容器镜像 ID"
  assert_contains "$CASE_DIR/out.txt" "imageDigest（RepoDigest）：sha256:digest-old" "输出含 RepoDigest"
  assert_contains "$CASE_DIR/out.txt" "hostSha（live /version.json repoSha" "hostSha 来自 live /version.json"
  assert_contains "$CASE_DIR/out.txt" "DIVERGED" "tag 是 $SHA_A、live 是 $SHA_B，应报 DIVERGED（不被 tag 误导）"
}

# 用例 14：冒烟已通过但写部署记录失败 → 回滚（旧容器仍可恢复，因记录
# 先写后删）；退出 1、输出无 DEPLOYED、回滚结果如实报。
# 机制（只动测试桩）：桩 docker run 把记录目录换成一个普通文件，后续
# write_record 落不下；锁文件在启动时已建好，不受影响。
test_record_write_failure_rolls_back() {
  fresh_case 18074
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_A" "sha256:img-old"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "$DIGEST_OLD_FULL"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "$DIGEST_NEW_FULL"
  export DOCKER_RUN_BREAK_RECORDS=1 RECORDS_RO_DIR="$RECORDS"
  # 不设 CURL_VERSION_JSON：冒烟时桩按 run 的 marker 报 SHA_B，
  # 回滚验旧容器时桩按 start 的 marker 报 SHA_A。
  export CURL_VERSION_SHA="$SHA_A"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "1" "记录写失败后 deploy.sh 退出码 1"
  assert_eq "$(container_status scratch-host)" "running" "旧容器已重启回 scratch-host（记录先写，旧容器还在）"
  if grep -Fq "scratch-host-prev|" "$DOCKER_STATE/containers"; then t_fail "scratch-host-prev 不应残留"; else t_ok "scratch-host-prev 不应残留"; fi
  assert_not_contains "$CASE_DIR/out.txt" "DEPLOYED" "输出无 DEPLOYED（记录没落下就不能宣称部署成功）"
  assert_contains "$CASE_DIR/out.txt" "部署记录写失败" "输出明说部署记录写失败"
  assert_contains "$CASE_DIR/out.txt" "回滚校验通过" "回滚结果如实报：旧容器恢复且校验通过"
}

# 用例 15：RepoDigest 归一化三态——(a) 完整引用原样用；(b) 裸 digest 拼
# $IMAGE@值；(c) 怪值走 prevSha tag 回退。
test_rollback_digest_normalization() {
  # (a) 完整引用 $IMAGE@sha256:<64 位 hex>：原样用，无双份镜像名
  fresh_case 18075
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT" "$RECORDS"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  printf '{"time":"2026-01-01T00:00:00Z","kind":"deploy","status":"ok","hostSha":"%s","prevSha":"%s","webSha":"%s","imageDigest":"%s","imageId":"sha256:img-new","prevImageDigest":"%s","prevImageId":"sha256:img-old","detail":{}}\n' \
    "$SHA_B" "$SHA_A" "$SHA_C" "$DIGEST_NEW_FULL" "$DIGEST_OLD_FULL" > "$RECORDS/deploy-2026-01-01T00:00:00Z-$SHA_B.json"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "$DIGEST_OLD_FULL"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_A\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "(a) 完整 RepoDigest 引用：rollback 退出 0"
  if [ -f "$DOCKER_STATE/run.log" ] && grep -Fq "$DIGEST_OLD_FULL" "$DOCKER_STATE/run.log" && ! grep -Fq "$IMAGE@$IMAGE@" "$DOCKER_STATE/run.log"; then
    t_ok "(a) docker run 原样用完整引用，无双份镜像名"
  else t_fail "(a) docker run 应原样用完整引用 $DIGEST_OLD_FULL，无双份镜像名"; fi
  # (b) 裸 digest sha256:<64 位 hex>：拼 $IMAGE@值
  fresh_case 18076
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT" "$RECORDS"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  printf '{"time":"2026-01-01T00:00:00Z","kind":"deploy","status":"ok","hostSha":"%s","prevSha":"%s","webSha":"%s","imageDigest":"%s","imageId":"sha256:img-new","prevImageDigest":"%s","prevImageId":"sha256:img-old","detail":{}}\n' \
    "$SHA_B" "$SHA_A" "$SHA_C" "$DIGEST_NEW_FULL" "$DIGEST_OLD_BARE" > "$RECORDS/deploy-2026-01-01T00:00:00Z-$SHA_B.json"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "$DIGEST_OLD_BARE"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_A\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "(b) 裸 digest：rollback 退出 0"
  if [ -f "$DOCKER_STATE/run.log" ] && grep -Fq "$IMAGE@$DIGEST_OLD_BARE" "$DOCKER_STATE/run.log"; then
    t_ok "(b) docker run 用拼好的 $IMAGE@$DIGEST_OLD_BARE"
  else t_fail "(b) docker run 应该用拼好的 $IMAGE@$DIGEST_OLD_BARE"; fi
  # (c) 怪值 digest：走 prevSha tag 回退，带警告
  fresh_case 18077
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT" "$RECORDS"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  printf '{"time":"2026-01-01T00:00:00Z","kind":"deploy","status":"ok","hostSha":"%s","prevSha":"%s","webSha":"%s","imageDigest":"%s","imageId":"sha256:img-new","prevImageDigest":"sha256:digest-old","prevImageId":"sha256:img-old","detail":{}}\n' \
    "$SHA_B" "$SHA_A" "$SHA_C" "$DIGEST_NEW_FULL" > "$RECORDS/deploy-2026-01-01T00:00:00Z-$SHA_B.json"
  seed_image "$IMAGE:$SHA_A" "sha256:img-old" "$DIGEST_OLD_BARE"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_A\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "(c) 怪值 digest：rollback 退出 0（tag 回退）"
  assert_contains "$CASE_DIR/out.txt" "怪值" "输出明说记录里的 digest 是怪值"
  if [ -f "$DOCKER_STATE/run.log" ] && grep -Fq "$IMAGE:$SHA_A" "$DOCKER_STATE/run.log"; then
    t_ok "(c) docker run 走 prevSha tag 回退（$IMAGE:$SHA_A）"
  else t_fail "(c) docker run 应该走 prevSha tag 回退（$IMAGE:$SHA_A）"; fi
}

# 用例 16a：NO-OP 四项缺一 (ii)——imageId 相同但容器未运行 → 部署
test_noop_container_not_running() {
  fresh_case 18078
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "exited" "$IMAGE:$SHA_B" "sha256:img-new"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "$DIGEST_NEW_FULL"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_B\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "容器未运行时不 NO-OP、部署成功退出 0"
  assert_contains "$CASE_DIR/out.txt" "不 NO-OP" "输出明说不 NO-OP"
  assert_contains "$CASE_DIR/out.txt" "未在运行" "输出明说容器未在运行"
  assert_contains "$CASE_DIR/out.txt" "DEPLOYED" "输出含 DEPLOYED"
}

# 用例 16b：NO-OP 四项缺一 (iii)——imageId 相同、在运行、/health 非 200 → 不 NO-OP
test_noop_health_fails() {
  fresh_case 18079
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_B" "sha256:img-new"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "$DIGEST_NEW_FULL"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_B\",\"starterPresent\":true}"
  export CURL_HEALTH_CODE=500 CURL_HEALTH_FAIL_FIRST=1
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "/health 不通过时不 NO-OP、部署成功退出 0"
  assert_contains "$CASE_DIR/out.txt" "不 NO-OP" "输出明说不 NO-OP"
  assert_contains "$CASE_DIR/out.txt" "/health 未 200" "输出明说 /health 未 200"
  assert_contains "$CASE_DIR/out.txt" "DEPLOYED" "输出含 DEPLOYED"
}

# 用例 16c：NO-OP 四项缺一 (iv)——imageId 相同、在运行、/health 200 但
# repoSha 不等于目标 → 不 NO-OP
test_noop_reposha_mismatch() {
  fresh_case 18080
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_B" "sha256:img-new"
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "$DIGEST_NEW_FULL"
  export CURL_VERSION_SHA="$SHA_A"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "repoSha 不符时不 NO-OP、部署成功退出 0"
  assert_contains "$CASE_DIR/out.txt" "不 NO-OP" "输出明说不 NO-OP"
  assert_contains "$CASE_DIR/out.txt" "repoSha=$SHA_A，与目标 $SHA_B 不符" "输出明说 repoSha 不符"
  assert_contains "$CASE_DIR/out.txt" "DEPLOYED" "输出含 DEPLOYED"
}

# 用例 16d：NO-OP 四项缺一 (v)——digest/imageId 取不到、tag SHA 相同 →
# 不 NO-OP、继续部署（绝不凭 tag SHA 宣告 NO-OP）
test_noop_digest_unknown() {
  fresh_case 18081
  make_gui_dist "$GUI_DIST_DIR"
  seed_container "scratch-host" "running" "$IMAGE:$SHA_B" ""
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "$DIGEST_NEW_FULL"
  export CURL_VERSION_JSON="{\"repoSha\":\"$SHA_B\",\"starterPresent\":true}"
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "0" "digest 取不到、tag 相同时不 NO-OP、部署成功退出 0"
  assert_contains "$CASE_DIR/out.txt" "不 NO-OP" "输出明说不 NO-OP"
  assert_contains "$CASE_DIR/out.txt" "不得仅凭 tag SHA" "输出明说不得仅凭 tag SHA 宣告 NO-OP"
  assert_contains "$CASE_DIR/out.txt" "DEPLOYED" "输出含 DEPLOYED"
}

# 用例 17：首次迁移失败恢复——无容器、最新备份快照为空、更早备份有可用
# 静态快照 → deploy 失败（docker run 失败）→ 旧静态服务被拉起且
# /bridge-host.html 真实 200，deploy 退出 1 且回滚结果如实报。
test_first_migration_failure_restores_static() {
  fresh_case 18082
  rm -f /tmp/kc-host-static.pid /tmp/kc-host-static.log
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT"
  STATIC_ROOT="$CASE_DIR/static-root"
  make_gui_dist "$STATIC_ROOT"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  BDIR_OLD="$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  cat > "$BDIR_OLD/host-service-snapshot.sh" <<SNAP_EOF
SNAPSHOT_TIME="2026-01-01T00:00:00Z"
SNAPSHOT_PORT=18082
SNAPSHOT_PROBE="ss"
SNAPSHOT_PID="unknown"
SNAPSHOT_KIND="static"
SNAPSHOT_CMDLINE="python3 -m http.server 18082"
SNAPSHOT_CWD="$STATIC_ROOT"
declare -a SNAPSHOT_ARGV=([0]="python3" [1]="-m" [2]="http.server" [3]="18082")
SNAP_EOF
  seed_image "$IMAGE:$SHA_B" "sha256:img-new" "$DIGEST_NEW_FULL"
  export DOCKER_RUN_FAIL=1
  export CURL_PASSTHROUGH=1
  bash "$SCRIPT_DIR/deploy.sh" "$SHA_B" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  STATIC_PID="$(cat /tmp/kc-host-static.pid 2>/dev/null || echo unknown)"
  assert_eq "$rc" "1" "首次迁移 deploy 失败后退出 1"
  assert_contains "$CASE_DIR/out.txt" "沿用更早备份的可用静态快照" "§2 备份：空快照不遮好快照，沿用更早备份的快照"
  assert_contains "$CASE_DIR/out.txt" "旧静态服务已恢复" "回滚：旧静态服务已按快照恢复"
  assert_not_contains "$CASE_DIR/out.txt" "DEPLOYED" "输出无 DEPLOYED"
  if [ "$STATIC_PID" != "unknown" ] && "$REAL_CURL" -fsS -m 5 "http://127.0.0.1:18082/bridge-host.html" >/dev/null 2>&1; then
    t_ok "拉起的静态服务 /bridge-host.html 真实 200"
  else t_fail "拉起的静态服务 /bridge-host.html 应真实 200（pid=$STATIC_PID）"; fi
  if [ "$STATIC_PID" != "unknown" ] && [[ "$STATIC_PID" =~ ^[0-9]+$ ]]; then kill "$STATIC_PID" 2>/dev/null || true; fi
}

# 用例 18：fuser 误清理防护——快照 pid 对不上的未知监听者占着端口 →
# rollback 静态路由不得杀它（事后仍活着）。
test_rollback_static_unknown_listener_not_killed() {
  fresh_case 18083
  make_gui_dist "$GUI_DIST_DIR"
  mkdir -p "$BACKUP_ROOT"
  cp -a "$GUI_DIST_DIR" "$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  BDIR="$BACKUP_ROOT/gui-dist-backup-20260101-000000"
  cat > "$BDIR/host-service-snapshot.sh" <<SNAP_EOF
SNAPSHOT_TIME="2026-01-01T00:00:00Z"
SNAPSHOT_PORT=18083
SNAPSHOT_PROBE="ss"
SNAPSHOT_PID="unknown"
SNAPSHOT_KIND="static"
SNAPSHOT_CMDLINE="python3 -m http.server 18083"
SNAPSHOT_CWD="$GUI_DIST_DIR"
declare -a SNAPSHOT_ARGV=([0]="python3" [1]="-m" [2]="http.server" [3]="18083")
SNAP_EOF
  # 未知监听者：真实 python 服务占着端口，但命令行与快照对不上
  # 注意：python 必须单独后台化（分号分隔），$! 才是 python 本身的 pid；
  # 写成 (cd ... && python ... & echo $!) 时 $! 拿到的是立刻退出的子 shell。
  (cd "$GUI_DIST_DIR"; "$REAL_PYTHON3" -m http.server 18083 >/tmp/kc-unknown-listener.log 2>&1 < /dev/null 9>&- & echo $! > /tmp/kc-unknown-listener.pid)
  sleep 1
  UNKNOWN_PID="$(cat /tmp/kc-unknown-listener.pid 2>/dev/null || echo unknown)"
  export SS_LISTENING=1 SS_PORT=18083 SS_PID="$UNKNOWN_PID"
  export PS_CMDLINE="python3 -m http.server 9999"
  bash "$SCRIPT_DIR/rollback.sh" > "$CASE_DIR/out.txt" 2>&1; rc=$?
  assert_eq "$rc" "1" "未知监听者占端口时 rollback 退出 1"
  assert_contains "$CASE_DIR/out.txt" "对不上" "输出明说监听者与快照对不上"
  assert_contains "$CASE_DIR/out.txt" "不杀任何进程" "输出明说按纪律不杀任何进程"
  assert_not_contains "$CASE_DIR/out.txt" "ROLLBACK-OK" "不得宣称 ROLLBACK-OK"
  if [ "$UNKNOWN_PID" != "unknown" ] && kill -0 "$UNKNOWN_PID" 2>/dev/null && "$REAL_CURL" -fsS -m 5 "http://127.0.0.1:18083/bridge-host.html" >/dev/null 2>&1; then
    t_ok "未知监听者事后仍活着（未被误杀）"
  else t_fail "未知监听者事后应仍活着（pid=$UNKNOWN_PID）"; fi
  if [ "$UNKNOWN_PID" != "unknown" ] && [[ "$UNKNOWN_PID" =~ ^[0-9]+$ ]]; then kill "$UNKNOWN_PID" 2>/dev/null || true; fi
}

# 用例 19：四个脚本均不含 fuser -k（无差别清端口已删干净）。
test_no_fuser_kill_in_scripts() {
  for s in deploy.sh rollback.sh backup.sh status.sh; do
    if grep -Fq "fuser -k" "$SCRIPT_DIR/$s"; then t_fail "$s 不应含 fuser -k"; else t_ok "$s 不含 fuser -k"; fi
  done
}

run_test "1. bash -n 全部四个脚本" test_bash_n
run_test "2. docker run 在停旧容器后失败 → 旧容器重启＋回滚记录" test_docker_run_fails_rolls_back
run_test "3. /version.json 解析失败 → 走回滚" test_json_parse_failure_rolls_back
run_test "4. 端口被无 /health 的旧静态服务占用 → 干净 abort" test_port_occupied_clean_abort
run_test "5a. digest 相同 → NO-OP" test_noop_same_digest
run_test "5b. digest 不同（同标签）→ 部署；CORS CRLF 通过" test_deploy_digest_differs_same_tag
run_test "6. 互斥锁被占 → 第二次快速失败" test_lock_contention_fails_fast
run_test "7. 无旧容器但有上一成功记录 → 用 digest 重起上一成功镜像" test_rollback_rerun_prev_image
run_test "8. 有旧静态服务快照 → rollback 拉起旧服务并验 200" test_rollback_restart_static_service
run_test "9. backup.sh 写运行快照（static / docker 两路）" test_backup_writes_snapshot
run_test "10. rollback 第 1 路：旧容器重启＋健康校验" test_rollback_prev_container
run_test "11. 三路都不可用 → ROLLBACK-FAILED" test_rollback_nothing_available
run_test "12. 旧容器起不来 → 不 abort，继续用记录重起" test_rollback_start_fails_falls_through
run_test "13. status.sh digest 口径 hostSha" test_status_digest_based
run_test "14. 记录写失败 → 回滚（旧容器仍可恢复）" test_record_write_failure_rolls_back
run_test "15. RepoDigest 归一化三态（完整引用/裸 digest/怪值）" test_rollback_digest_normalization
run_test "16a. NO-OP 缺一 (ii)：容器未运行 → 部署" test_noop_container_not_running
run_test "16b. NO-OP 缺一 (iii)：/health 非 200 → 不 NO-OP" test_noop_health_fails
run_test "16c. NO-OP 缺一 (iv)：repoSha 不符 → 不 NO-OP" test_noop_reposha_mismatch
run_test "16d. NO-OP 缺一 (v)：digest 取不到、tag 相同 → 不 NO-OP" test_noop_digest_unknown
run_test "17. 首次迁移失败 → 旧静态服务按快照恢复" test_first_migration_failure_restores_static
run_test "18. fuser 误清理防护：未知监听者不得被杀" test_rollback_static_unknown_listener_not_killed
run_test "19. 四个脚本均不含 fuser -k" test_no_fuser_kill_in_scripts

echo "================ 汇总 ================"
echo "通过：$PASS_COUNT，失败：$FAIL_COUNT"
echo "临时目录：$TEST_ROOT"
if [ "$FAIL_COUNT" -gt 0 ]; then
  echo "RESULT: FAIL"
  exit 1
fi
echo "RESULT: PASS"
exit 0
