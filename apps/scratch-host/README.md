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
| `serve-prod.test.mjs` | 生产模式回归：CORS、`/health`、`/version.json`、扁平布局、穿越防护、405、.sb3（node:test） |
| `flatten.test.mjs` | 铺平回归：临时 fixture 验移动、改写、复制、`version.json`（node:test） |

生产约束（全部保持，见任务审计结论）：

- GUI 地址 `https://8602-agqyaa5wasdjfhjlhvvdhxppem.instabox.tech/bridge-host.html`；
  父页面 origin `https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech`。
- 所有生产响应带 `Access-Control-Allow-Origin: *`（不能丢）。
- 浏览器实际请求顶层 `/static/...`、`/chunks/...`、`/scratch-gui-standalone.js`（扁平布局）。
- `dance-show-starter.sb3` 只在机器上有，**绝不提交进公开仓库**；容器内
  通过只读 bind-mount 挂载机器侧保留文件来提供。镜像内绝不伪造该文件
  （CI 断言它 404 且 `starterPresent` 为 false）。

## 自动化流程

```
push/PR 改 apps/scratch-host/** → .github/workflows/scratch-host.yml
  test:  node --test host.settle.test.mjs serve-prod.test.mjs flatten.test.mjs
  build: PR  只构建不推送 + 本地跑冒烟
         push 推送 GHCR ghcr.io/hellomrduan/kidscoding-scratch-host:<sha>
               及 channel-<分支 slug>（build-args GIT_SHA）
  compat (仅 push): 拉已推送镜像重断言（/health、/version.json repoSha、
         host.js 三标记、bridge-host.html、config.js、真实 /static 与
         /chunks 200 + CORS、starter 404 且 starterPresent false）
  drift-check (仅 workflow_dispatch): node scripts/check-host-compat.mjs
```

诚实边界（与 deploy.yml 同款）：**workflow 只负责“镜像已发布”，永不宣称
已部署**。部署只在 back-instabox 上由 `scripts/scratch-host-deploy/deploy.sh`
执行，凭证是它的部署记录 JSON + 线上 `/version.json` 的 repoSha。

宿主代码未变时不触发构建部署（workflow paths 过滤）。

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

## 机器侧激活步骤（文档——不在本任务执行）

前置：以下每一项都须在 back-instabox 上核实/配置后才能第一次跑
`deploy.sh`。任何一项不满足就停下，不要强行部署。

1. **Docker 在场**：`docker --version`、`docker ps` 均正常；当前登录用户
   能跑 docker（否则 `deploy.sh` 会在第一步停下）。
2. **deploy-agent 配置**：确认 back-instabox 的 deploy-agent 是否存在、走
   哪个镜像源。宿主部署不依赖 deploy-agent 的自动拉起（`deploy.sh` 由
   部署方手动触发），但须确认 deploy-agent 不会把 `scratch-host` 容器当
   成异常清理掉、也不会自动重启旧静态服务顶掉 8602。
3. **GHCR 拉取凭证复用**：`docker pull ghcr.io/hellomrduan/kidscoding-scratch-host:<sha>`
   须能成功。复用机器上已有的 GHCR 登录（与 `kidscoding-web` 镜像同一
   凭证）；若机器上从未登录过 GHCR，先按 web 镜像的已有方式登录一次，
   不要新建凭证、不要把 token 写进仓库。
4. **starter 资产目录**：确认机器侧保留的 `dance-show-starter.sb3` 完整
   路径（须存在且非空），设为 `STARTER_FILE`。它是 duan 孩子作品的衍生
   文件，只读挂载，部署全程绝不覆盖、绝不删除。
5. **8602 端口映射**：确认当前 8602 上跑的是旧静态服务（`gui-dist/` +
   cors-server 或同类），先按人工部署材料停掉它（`deploy.sh` 检测到
   8602 被非 docker 进程占用时会停下，不强行顶掉）。新容器映射
   `-p 8602:8602`，`--restart unless-stopped`。
6. **备份目录**：设 `GUI_DIST_DIR`（live gui-dist）与 `BACKUP_ROOT`；
   先跑一次 `bash backup.sh`，须看到 `BACKUP-OK` 与 `BACKUP-MATCHES-LIVE`，
   否则不得进入部署。
7. **部署记录目录**：默认 `$BACKUP_ROOT/deploy-records`，`deploy.sh`
   每次部署/回滚都写一份 JSON（时间、hostSha、上版、webSha、镜像 digest、
   健康结果）。

激活后第一次部署：

```bash
export GUI_DIST_DIR=<live gui-dist> BACKUP_ROOT=<备份根>
export STARTER_FILE=<机器侧 dance-show-starter.sb3 完整路径>
bash scripts/scratch-host-deploy/backup.sh
bash scripts/scratch-host-deploy/deploy.sh <TARGET_SHA>
bash scripts/scratch-host-deploy/status.sh
```

`TARGET_SHA` 为 40 位提交 SHA（即 CI 发布的镜像 tag）。部署成功后
`status.sh` 应显示 `IN SYNC`（hostSha == webSha）或明确的两端 SHA；
`docker ps` 里 `scratch-host` 应为 `(healthy)`。

## 回滚与监控

- `deploy.sh` 任一冒烟失败自动回滚（停新容器、重启旧容器、写回滚记录）。
- 人工回滚：`bash scripts/scratch-host-deploy/rollback.sh [备份目录]`
  （默认最新备份）；先把 live gui-dist 移到带时间戳的残留目录（不直接删），
  再拷回备份，并重启旧版容器。
- 监控：容器 HEALTHCHECK（30 秒一轮 `/health`）；`bash status.sh` 看
  两端 SHA；漂移走 `node scripts/check-host-compat.mjs` 或 workflow 的
  `drift-check`（workflow_dispatch）。
- 旧静态服务路径（gui-dist + cors-server）保留为回滚底牌：备份链与恢复
  演练见 `scripts/scratch-host-deploy/README.md` 与人工部署材料 §3.1。

## 自动化部署后的实际验证方案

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

六项全部 PASS 才算自动化部署验证通过；任一 FAIL 即按回滚一节回滚，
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
