# Scratch GUI 宿主（apps/scratch-host）

独立 Scratch GUI（scratch-gui 15.3.0 standalone）+ `kidscoding-scratch-bridge`
v1 桥接的宿主服务。KidsCoding 课程页（父页面）把它嵌在 iframe 里：
课程层发 `load-project`/`get-project`/`key`，宿主在真实 GUI/VM 上执行。

## 架构

| 文件 | 作用 |
| --- | --- |
| `prepare.mjs` | `npm pack @scratch/scratch-gui@15.3.0`（sha512 pin 校验）→ 解出 `package/dist` + `LICENSE` + `TRADEMARK` 到 `site/`，拷入 `host.html`/`host.js`/`host.css` |
| `flatten.mjs` | 构建辅助：`site/dist/*` 铺平到 `site/` 根，`host.html` 引用 `./dist/scratch-gui-standalone.js` 改 `./scratch-gui-standalone.js`，另拷 `bridge-host.html`，写 `version.json` |
| `serve.mjs` | 静态服务。开发默认：`127.0.0.1:8610`，`/static\|/chunks` 映射 `site/dist/`，`/` 返回 `host.html`。生产 opt-in（`SCRATCH_HOST_MODE=prod`）：见下 |
| `host.js` | 桥接协议实现（`get-project`/`load-project`/`key`，5 MiB 上限，origin+来源校验，`setProjectId(GUI.defaultProjectId)` 默认作品、`waitForProjectSettled`、key 转发）。**不动** |
| `host.html` | 开发入口；生产入口是铺平后的 `bridge-host.html`（同一内容、扁平引用） |
| `Dockerfile` | 多阶段镜像：build 段 `npm pack` + `prepare.mjs` + `flatten.mjs`；run 段 `node:20-bookworm-slim`、非 root、`/health` HEALTHCHECK、8602 |
| `contract.json` | 版本兼容契约：`{protocol:'kidscoding-scratch-bridge', version:1, requires:[...]}` |
| `host.settle.test.mjs` | 首次 load-project 与 GUI 默认载入串行化回归（node:test） |
| `serve-prod.test.mjs` | 生产模式回归：CORS、`/health`（含 OPS-105 宿主标识/repoSha/contractVersion）、`/version.json`、扁平布局、穿越防护、405、.sb3（node:test） |
| `host-css.test.mjs` | 窄屏布局回归：<=1023 上下布局、<=450 编辑区缩放与积木分类栏默认可见（OPS-103/105，node:test；OPS-105 起纳入 scratch-host.yml test job） |
| `flatten.test.mjs` | 铺平回归：临时 fixture 验移动、改写、复制、`version.json`（node:test） |

生产约束（全部保持，见任务审计结论）：

- GUI 地址 `https://8602-agqyaa5wasdjfhjlhvvdhxppem.instabox.tech/bridge-host.html`；
  父页面 origin `https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech`。
- 所有生产响应带 `Access-Control-Allow-Origin: *`（不能丢）。
- 浏览器实际请求顶层 `/static/...`、`/chunks/...`、`/scratch-gui-standalone.js`（扁平布局）。
- `dance-show-starter.sb3` 只在机器上有，**绝不提交进公开仓库**；容器内
  通过只读 bind-mount 挂载机器侧保留文件来提供。镜像内绝不伪造该文件
  （CI 断言它 404 且 `starterPresent` 为 false）。

## 镜像发布流程（只到镜像发布，不是自动部署）

```
push/PR 改 apps/scratch-host/** → .github/workflows/scratch-host.yml
  test:  node --test host.settle.test.mjs serve-prod.test.mjs flatten.test.mjs host-css.test.mjs
  build: PR  只构建不推送 + 本地跑冒烟
         push 推送 GHCR ghcr.io/hellomrduan/kidscoding-scratch-host:<sha>
               及 channel-<分支 slug>（build-args GIT_SHA）
  compat (仅 push): 拉已推送镜像重断言（/health、/version.json repoSha、
         host.js 三标记、bridge-host.html、config.js、真实 /static 与
         /chunks 200 + CORS、starter 404 且 starterPresent false）
  drift-check (仅 workflow_dispatch): node scripts/check-host-compat.mjs
```

诚实边界（与 deploy.yml 同款，workflow 结尾原话）：**`IMAGE PUBLISHED — NOT
DEPLOYED`——workflow 只负责“镜像已发布”，永不宣称已部署**。合入 main 不会
触发任何机器侧部署。部署只在 back-instabox 上由部署方手动执行
`scripts/scratch-host-deploy/deploy.sh`，凭证是它的部署记录 JSON + 线上
`/version.json` 的 repoSha；宿主部署不写 `deploys.log`（那是主应用
deploy-agent 的部署凭证，与宿主无关）。

宿主代码未变时不触发构建（workflow paths 过滤）。

## 已实现与未实现（SYS-125 第 7 项审计结论，2026-12-05）

正式允许的部署接入机制——先说结论：**今天没有任何一条正式允许的、把宿主
镜像自动部署到机器上的接入机制。**主应用的机制（`deploy.yml` 构建并推送
GHCR → 仅 main 的 wake 访问公网 URL 唤醒机器 → 机器侧 deploy-agent 按自己
的周期拉取并应用指定分支镜像 → 以机器上 `deploys.log` 的 DEPLOYED 记录为准）
只覆盖 `kidscoding-web` 镜像。仓库内没有任何文件把
`kidscoding-scratch-host` 接入该机制：`deploy.yml` 全文只在第 144 行提到
scratch-host，且只是 test job 跑 `host.settle.test.mjs`；除本 README 的激活
清单外，全仓库无任何 `deploy-agent` 引用；`scratch-host.yml` 无 wake、无
定时、无任何机器调用。宿主今天唯一正式允许的部署路径，是部署方在
back-instabox 上手动 `bash deploy.sh <TARGET_SHA>`。

**SYS-125 / PR #633 只交付容器化与镜像 CI；CD（自动部署、deploy-agent 接线、
机器侧激活）未实现；合入 PR 不部署任何东西；激活事项继续 BLOCKED。**

| 状态 | 内容 | 证据 |
| --- | --- | --- |
| 已实现 | 镜像构建与发布：scratch-host.yml test/build/compat（PR 只构建不推送 + 本地冒烟；push 推 GHCR `<sha>` 与 `channel-<分支 slug>`） | `.github/workflows/scratch-host.yml` |
| 已实现 | hook 脚本：backup/deploy/rollback/status 四个脚本只写进仓库 | `scripts/scratch-host-deploy/` |
| 已实现 | 漂移检查脚本与手动 drift-check（仅 workflow_dispatch） | `scripts/check-host-compat.mjs`、scratch-host.yml drift-check job |
| 已实现 | Web `/api/health` 返回 sha（GIT_SHA 构建参数） | `apps/web/src/app/api/health/route.ts`、`deploy/Dockerfile.web:33-34`、`deploy.yml` build-args |
| 未实现 | deploy-agent 接线：无。没有任何配置、脚本或 workflow 把宿主镜像交给 deploy-agent | 见上（仓库内零引用） |
| 未实现 | 定时 drift-check：无。drift-check 仅手动触发，无 schedule/cron、非合并门禁 | scratch-host.yml drift-check job `if: workflow_dispatch` |
| 未实现 | 机器侧激活：下节 7 项全部待核实（BLOCKED） | 下节清单 |
| 未实现 | 自动部署：无。**“脚本已编写”不等于“自动部署已实现”**；任何暗示合入即自动部署的说法都是错的 | scratch-host.yml 结尾 `IMAGE PUBLISHED — NOT DEPLOYED` |

兼容门禁实际跑在哪些环节：

- `check-host-compat.mjs` 只跑在两处：① drift-check job 手动触发时；
  ② 部署方本地手动 `node scripts/check-host-compat.mjs`。**没跑在**：
  PR/push CI（test/build/compat 均不调用它）、合并门禁（它不是门禁）、
  定时任务（没有）。
- `status.sh` 只在机器上由部署方手动跑；只做文本比对（IN SYNC /
  DIVERGED），不判定先后；先后须走 drift-check。
- compat job 只在 push 时跑；PR 时由 build job 内的本地冒烟断言替代
  （不推镜像）。

## 版本与兼容门禁

- `version.json`（构建时生成，随镜像走）：`{repoSha, scratchGui:'15.3.0',
  contractVersion:1, builtAt, image:'ghcr.io/hellomrduan/kidscoding-scratch-host:<sha>'}`。
  `/version.json` 请求时另附实时 `starterPresent`（starter 文件是否存在）。
- `contract.json`（仓库内）：桥接协议版本与能力清单。`contractVersion`
  升级时，旧 host 与新 web 的兼容结论由漂移检查判定。
- Web 侧 `/api/health` 返回 `{status:'ok', sha: <GIT_SHA 或 'unknown'>}`，
  GIT_SHA 由 `deploy/Dockerfile.web` 的构建参数写入（`deploy.yml` 传
  `GIT_SHA=${{ github.sha }}`；不是 `NEXT_PUBLIC_*`，不进 env 检查）。
- 漂移检查 `scripts/check-host-compat.mjs`：取公网 host `/version.json`
  与公网 web `/api/health` 的 sha，用 GitHub API 比较先后；
  host 落后且契约版本落后 → DRIFT（非零退出）；机器不可达 → 明确报
  `unreachable`（不伪装成通过）。只观测，不做定时任务、不做合并门禁。

## 机器侧激活步骤（7 项全部 BLOCKED 待办——不在本任务执行）

前置：以下 7 项全部待部署方在 back-instabox 上核实/配置后才能第一次跑
`deploy.sh`。任何一项不满足就停下，不要强行部署。按 2026-12-04 duan 的
指令：这份清单不再拿给 duan 确认；部署方按已有部署通道往前干，被安全检查
拦住的步骤不绕路、如实记为拦停。每项后注明该项所需的核实/授权——只列清单，
不向任何人索要确认。

1. **Docker 在场** [BLOCKED 待办]：`docker --version`、`docker ps` 均正常；当前登录用户
   能跑 docker（否则 `deploy.sh` 会在第一步停下）。所需：部署方在机器上实测
   上述命令（须机器操作权限）。
2. **deploy-agent 配置** [BLOCKED 待办]：仓库内无 deploy-agent 的任何配置——证据：除本
   清单外，全仓库无任何 `deploy-agent` 引用；`deploy.yml` 只字未提宿主镜像。
   本项只能由部署方在机器上核实：back-instabox 的 deploy-agent 是否存在、走
   哪个镜像源。宿主部署不依赖 deploy-agent 的自动拉起（`deploy.sh` 由
   部署方手动触发），但须确认 deploy-agent 不会把 `scratch-host` 容器当
   成异常清理掉、也不会自动重启旧静态服务顶掉 8602。所需：机器侧
   deploy-agent 配置的读取权限；如需改其配置，须部署方授权——没有该授权
   就保持 BLOCKED，不自行改机器配置。
3. **GHCR 拉取凭证复用** [BLOCKED 待办]：`docker pull ghcr.io/hellomrduan/kidscoding-scratch-host:<sha>`
   须能成功。复用机器上已有的 GHCR 登录（与 `kidscoding-web` 镜像同一
   凭证）；若机器上从未登录过 GHCR，先按 web 镜像的已有方式登录一次，
   不要新建凭证、不要把 token 写进仓库。所需：部署方在机器上核实
   `docker pull` 能成功（仓库内无机器侧凭证，仓库里核实不了）。
4. **starter 资产目录** [BLOCKED 待办]：确认机器侧保留的 `dance-show-starter.sb3` 完整
   路径（须存在且非空），设为 `STARTER_FILE`。它是 duan 孩子作品的衍生
   文件，只读挂载，部署全程绝不覆盖、绝不删除。所需：部署方确认机器侧
   文件路径与完整性。
5. **备份目录** [BLOCKED 待办]：设 `GUI_DIST_DIR`（live gui-dist）与 `BACKUP_ROOT`；
   在旧静态服务**还在跑**时先跑一次 `bash backup.sh`，须看到 `BACKUP-OK` 与
   `BACKUP-MATCHES-LIVE`，否则不得进入部署。备份必须在停服务之前做——
   backup.sh 的运行快照要在服务还在监听时取，停了再备快照就是空的，
   回滚时找不到旧静态服务。所需：部署方确认机器侧目录路径并实测一次备份。
6. **8602 端口映射** [BLOCKED 待办]：确认当前 8602 上跑的是旧静态服务（`gui-dist/` +
   cors-server 或同类），备份完成后再按人工部署材料停掉它。`deploy.sh` 的占用检查
   直接探 8602 监听本身（`ss`/`fuser`/`curl /`，不依赖 `/health`）：无运行
   容器时只要端口被占就干净 abort、什么都不动，绝不强行顶掉旧服务；有
   `/health` 与否都拦得住。新容器映射 `-p 8602:8602`，`--restart unless-stopped`。
   所需：机器上停旧静态服务的权限。
7. **部署记录目录** [BLOCKED 待办]：默认 `$BACKUP_ROOT/deploy-records`，`deploy.sh`
   每次部署/回滚都写一份 JSON（时间、hostSha、上版、webSha、镜像 digest、
   健康结果；另含 `imageId`、`prevImageDigest`（上一成功镜像的 RepoDigest，
   回滚重起用）、`prevImageId`）。部署与回滚共用同一互斥锁文件
   `scratch-host-deploy.lock`（`flock` 非阻塞；拿不到锁快速失败、不得盲目破锁）。
   所需：部署方确认该目录可写。

激活后第一次部署：

```bash
export GUI_DIST_DIR=<live gui-dist> BACKUP_ROOT=<备份根>
export STARTER_FILE=<机器侧 dance-show-starter.sb3 完整路径>
# 顺序：先备份（服务还在跑，快照有效）→ 再停旧静态服务 → 再 deploy
bash scripts/scratch-host-deploy/backup.sh
# 按人工部署材料停掉 8602 上的旧静态服务（第 6 项），再执行 deploy
bash scripts/scratch-host-deploy/deploy.sh <TARGET_SHA>
bash scripts/scratch-host-deploy/status.sh
```

`TARGET_SHA` 为 40 位提交 SHA（即 CI 发布的镜像 tag）。部署成功后
`status.sh` 应显示 `IN SYNC`（hostSha == webSha）或明确的两端 SHA；
`docker ps` 里 `scratch-host` 应为 `(healthy)`。

## 回滚与监控

- `deploy.sh` 切换点之后任一失败都走回滚（停新容器、重启旧容器、健康校验、
  写回滚记录；无旧容器时按可用静态快照恢复旧静态服务），绝不因 `set -e`
  直接退出丢掉旧容器；冒烟通过后先写部署记录、再删旧容器（记录写失败仍
  可回滚；删旧容器失败只警告不回滚）。NO-OP 须四项同时满足（镜像 digest/id
  一致、容器运行中、/health 200、/version.json repoSha 等于目标），任一项
  不满足就继续部署；digest/imageId 取不到时绝不凭 tag SHA 宣告 NO-OP。
  退出码：0 成功/no-op、1 部署失败（已回滚或无容器可恢复）、
  2 用法/前置检查失败、3 部署失败且回滚未通过校验。
- 人工回滚：`bash scripts/scratch-host-deploy/rollback.sh [备份目录]`
  （默认最新备份）；先把 live gui-dist 移到带时间戳的残留目录（不直接删），
  再拷回备份；然后按序试三路恢复（任一路成功都先过健康校验才可宣称
  ROLLBACK-OK）：① 重启 `scratch-host-prev` 旧容器；② 用部署记录里的上
  一成功镜像 digest（无 digest 时退回 prevSha tag 并明说漂移风险）重新
  `docker run`；③ 按备份里的旧静态服务快照（`host-service-snapshot.sh`）
  重新拉起 cors-server.py，验 `/bridge-host.html` 200。回滚校验三态：
  通过（exit 0）、部分通过（`/health` 200 但 `/version.json` 取不到/解析失败，
  repoSha 未核对，报 ROLLBACK-PARTIAL，exit 2）、失败（三路均不可用，
  ROLLBACK-FAILED，exit 1）。人工回滚也会写 `rollback-manual-<时间>-<pid>.json` 记录。
- 监控：容器 HEALTHCHECK（30 秒一轮 `/health`）；`bash status.sh` 看
  两端 SHA；漂移走 `node scripts/check-host-compat.mjs` 或 workflow 的
  `drift-check`（workflow_dispatch）。
- 旧静态服务路径（gui-dist + cors-server）保留为回滚底牌：备份链与恢复
  演练见 `scripts/scratch-host-deploy/README.md` 与人工部署材料 §3.1。

## 部署成功后的实际验证方案（手动部署成功后执行）

部署成功后，在真实浏览器（云浏览器 Environment 2）上按以下步骤验证，
逐项 PASS/FAIL 如实记录；任一失败先回滚（`rollback.sh`），再查原因，
不要在已部署的坏版本上反复试。

通过标准总则：每一步都以真实浏览器里看到/听到的行为为准，不以 CI 绿、
容器 healthy 或 curl 200 代替；验证用的作品与账号只用测试数据，不动
真实用户作品。

1. **键盘转发**（OPS-060 能力）：
   - 打开任意一节带按键脚本的 Scratch 课（例如舞台上有“按空格跳”脚本的
     课），点一下舞台取得焦点，按空格/方向键。
   - 通过：角色按脚本响应（跳/移动），且页面不滚动；连续按 5 次每次都响应。
   - 失败：按了没反应、页面滚动、或只有第一次响应。
2. **舞蹈秀首访**（`/studio/scratch/dance-show` 或舞蹈秀入口）：
   - 全新 profile/清掉宿主相关缓存后打开，等待 GUI 加载完成。
   - 通过：Abby 四造型可见、Dance Space 音乐能真实播放、绿旗后跳舞、
     舞台只有一个、检查按钮可用；`/version.json` 的 repoSha 与部署记录一致。
   - 失败：GUI 白屏、音乐无声、舞台多出默认 Sprite1、检查按钮一直禁用。
3. **舞蹈秀回访**（保存恢复）：
   - 在舞蹈秀里改一次等待时间、保存，关掉标签页重开同一课。
   - 通过：修改后的等待时间还在（速度变了），作品未丢、未回到默认作品。
   - 失败：重开后变回默认作品、或修改丢失。
4. **自由创作中心**：
   - 打开自由创作，新建作品、加一个角色、写两块积木、运行、保存、重开。
   - 通过：新建/运行/保存/重开全程可用，作品列表里能找到该作品并继续编辑。
   - 失败：任一环节报错、保存后找不到作品、重开后内容丢失。
5. **正式课程**（抽一节 G2-U4 或 G3 的 Scratch 课）：
   - 按课程指引走完一节：加载课节工程、按提示改脚本、运行、点检查。
   - 通过：课节工程正确载入（无默认作品混入）、检查按真实运行结果给
     通过/不通过、提示分级正常。
   - 失败：载入后出现默认 Sprite1、检查锁死、或未运行就通过。
6. **课后练习**：
   - 打开一节课的课后练习，完成并提交一次，再刷新页面重进。
   - 通过：练习检查正常、提交后状态保留、刷新后不丢进度、编辑器不锁死。
   - 失败：练习检查锁住编辑器、提交后状态丢失、刷新后回到初始状态。

六项全部 PASS 才算部署验证通过；任一 FAIL 即按回滚一节回滚，
并把失败现象（截图 + 复现步骤 + 部署记录）记进部署记录，不得标通过。

## 漂移检查脚本用法

```bash
node scripts/check-host-compat.mjs
```

- `IN SYNC`（exit 0）：host 与 web 同一 SHA。
- `BEHIND-COMPATIBLE`（exit 0）：web 已新于 host，但契约版本一致，暂不漂移。
- `DRIFT`（exit 1）：web 已新于 host 且 host 契约版本落后，须重新部署宿主。
- `UNREACHABLE`（exit 2）：任一公网端点取不到——先查机器/网关，不算通过。
- `UNKNOWN`（exit 1）：SHA 无效或无法排序，须人工核查。
