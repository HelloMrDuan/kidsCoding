# scripts/scratch-host-deploy — 宿主机器侧 hook 脚本（SYS-125）

只写进仓库，**不在 CI 跑、不在 Muse VM 上执行**。在 back-instabox 上由部署方
以 `bash <脚本>` 执行（经 gh_kc.py 提交的文件在 git 里是 100644，
不可直接 `./deploy.sh`，一律用 `bash` 调用）。

## 定位与诚实边界（SYS-125 第 7 项审计结论，2026-12-05）

- **这四个脚本只是“已编写”，不是“自动部署已实现”。**今天没有任何一条
  正式允许的、把宿主镜像自动部署到机器上的接入机制：主应用的机制
  （`deploy.yml` 构建推 GHCR → 仅 main 的 wake → 机器侧 deploy-agent 按周期
  拉取应用 → `deploys.log` DEPLOYED 记录为准）只覆盖 `kidscoding-web`
  镜像；仓库内没有任何文件把 `kidscoding-scratch-host` 接入该机制
  （`deploy.yml` 全文只在第 144 行提到 scratch-host，且只是 test job 跑
  `host.settle.test.mjs`；除激活清单外，全仓库无任何 `deploy-agent` 引用；
  `scratch-host.yml` 无 wake、无定时、无任何机器调用）。
- 宿主今天唯一正式允许的部署路径，是部署方在 back-instabox 上手动
  `bash deploy.sh <TARGET_SHA>`。合入 main 不会触发任何机器侧部署；
  scratch-host.yml 结尾原话：`IMAGE PUBLISHED — NOT DEPLOYED`。
- 机器侧激活 7 项（Docker、deploy-agent 配置、GHCR 凭证、starter 目录、
  8602 映射、备份目录、部署记录目录）全部 BLOCKED 待办，见
  `apps/scratch-host/README.md` 机器侧激活一节；按 2026-12-04 duan 的指令，
  不再拿清单去烦 duan 确认，被安全检查拦住的步骤不绕路、如实记为拦停。
- 漂移检查只观测：`check-host-compat.mjs` 只在 drift-check job 手动触发
  或部署方本地手动跑时执行，无定时、无合并门禁；`status.sh` 只做文本比对，
  不判定先后。

## 脚本

| 脚本 | 用途 |
| --- | --- |
| `backup.sh [备份目录]` | 部署前备份 live gui-dist，按人工部署材料 §3.1 做清单核对、sha256 对照、可用性校验；不通过即停 |
| `deploy.sh <TARGET_SHA>` | 无运行容器时先直接探 8602 监听本身（`ss`/`fuser`/`curl /`，不依赖 `/health`），被占就干净 abort；拉目标镜像 → NO-OP 四项检查（镜像 digest/id 一致、容器运行中、/health 200、/version.json repoSha 等于目标，缺一就部署；digest/imageId 取不到时绝不凭 tag SHA 宣告 NO-OP）→ 备份（含 8602 运行快照；新快照为空时沿用更早备份的可用静态快照，不让空快照遮住好快照）→ 停旧容器（保留为 `scratch-host-prev`）→ 起新容器（只读 bind-mount starter）→ 验 /health、/version.json repoSha、契约冒烟 → 通过先写部署记录、再删旧容器（记录写失败仍可回滚；删旧容器失败只警告不回滚）；切换点之后任一失败都走回滚（停新容器、重启旧容器、健康校验、写回滚记录；无旧容器时按可用静态快照恢复旧静态服务），绝不因 `set -e` 直接退出。退出码：0 成功/no-op、1 部署失败、2 用法/前置检查失败、3 部署失败且回滚未通过校验 |
| `rollback.sh [备份目录]` | 按备份恢复 gui-dist，再按序试三路恢复（任一路成功都先过健康校验）：① 重启 `scratch-host-prev` 旧容器；② 用部署记录里的上一成功镜像 digest（digest 先归一化：含 `@` 的完整引用原样用，裸 `sha256:<64 位 hex>` 拼 `$IMAGE@` 值，怪值走 prevSha tag 回退并明说漂移风险）重新 `docker run`；③ 按备份里的旧静态服务快照重新拉起 cors-server.py（按新到旧在全部备份里找最近一份可用静态快照；端口被占时只杀与快照 cmdline 核对一致的监听者，对不上就停下、什么都不杀）。校验三态：通过 ROLLBACK-OK（exit 0）、部分通过 ROLLBACK-PARTIAL（`/health` 200 但 repoSha 未核对，exit 2）、三路均不可用 ROLLBACK-FAILED（exit 1）；人工回滚也写 `rollback-manual-<时间>-<pid>.json` 记录 |
| `status.sh` | 打印当前容器镜像 ID + RepoDigest、live `/version.json` 的 repoSha、公网 web `/api/health` 的 sha 与文本比对结论（digest 口径，不再解析镜像标签后缀） |

## 环境变量（激活时确认，见 apps/scratch-host/README.md）

| 变量 | 说明 |
| --- | --- |
| `GUI_DIST_DIR`（必需） | live 的 gui-dist 目录 |
| `BACKUP_ROOT`（必需） | 备份根目录；部署记录默认写 `$BACKUP_ROOT/deploy-records` |
| `STARTER_FILE`（必需） | 机器侧保留的 `dance-show-starter.sb3` 完整路径，须存在且非空 |
| `IMAGE` | 镜像名，默认 `ghcr.io/hellomrduan/kidscoding-scratch-host` |
| `CONTAINER_NAME` | 默认 `scratch-host` |
| `HOST_PORT` | 默认 `8602` |
| `PARENT_ORIGIN` | 默认 `https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech` |
| `DEPLOY_RECORDS_DIR` | 默认 `$BACKUP_ROOT/deploy-records` |
| `WEB_HEALTH_URL` | 默认公网 web `/api/health` |
| `RESTORE_DRILL_PORT` | `backup.sh` 专用：设为端口号时另做一次恢复演练（临时目录 + 一次性静态服务验旧入口，完即停） |

## 调用方式

```bash
# 部署某版宿主（TARGET_SHA 为 40 位提交 SHA，即 CI 发布的镜像 tag）
bash deploy.sh <TARGET_SHA>

# 只备份（部署前 deploy.sh 会自动先跑一次）
bash backup.sh

# 回滚到最近一次备份 + 旧容器
bash rollback.sh

# 看当前状态
bash status.sh
```

## 回滚

- `deploy.sh` 切换点（旧容器停下改名）之后任一失败都走回滚（停新容器、
  重启旧容器、健康校验、写回滚记录 `rollback-<时间>-<SHA>.json` 到
  `DEPLOY_RECORDS_DIR`；无旧容器时按可用静态快照恢复旧静态服务），绝不因
  `set -e` 直接退出；回滚未通过校验时 exit 3。冒烟通过后先写部署记录、
  再删旧容器（记录写失败仍可回滚；删旧容器失败只警告不回滚）。部署与回滚
  共用同一互斥锁文件 `scratch-host-deploy.lock`
  （`flock` 非阻塞；拿不到锁快速失败、不得盲目破锁）。
- 人工回滚用 `bash rollback.sh [备份目录]`（默认最新备份）；脚本先把 live
  gui-dist 移到带时间戳的残留目录（不直接删），再拷回备份；然后按序试三路
  恢复：① 重启 `scratch-host-prev` 旧容器；② 用部署记录里的上一成功镜像
  digest（digest 先归一化：完整引用原样用，裸 digest 拼 `$IMAGE@` 值，
  怪值走 prevSha tag 回退并明说漂移风险）重新 `docker run`；
  ③ 按备份里的旧静态服务快照（`host-service-snapshot.sh`，按新到旧在全部
  备份里找最近一份可用静态快照）重新拉起 cors-server.py，验
  `/bridge-host.html` 200；端口被占时只杀与快照核对一致的监听者，对不上
  就停下、什么都不杀。任一路成功都先过健康校验才
  可宣称 ROLLBACK-OK；`/health` 200 但 repoSha 未核对时报 ROLLBACK-PARTIAL
  （exit 2），三路均不可用时 ROLLBACK-FAILED（exit 1），不编造旧版。
  人工回滚也写 `rollback-manual-<时间>-<pid>.json` 记录。
- 部署记录 JSON 是部署唯一凭证（时间、hostSha、上版、webSha、镜像 digest、
  健康结果；另含 `imageId`、`prevImageDigest`、`prevImageId`），与线上
  `/version.json` 的 repoSha 互相印证。宿主部署不写
  `deploys.log`——那是主应用 deploy-agent 的部署凭证，与宿主无关，不要
  拿它当宿主部署的证据。

## 监控

- 容器自带 HEALTHCHECK（30 秒一轮调 `/health`）；`docker ps` 看
  `(healthy)`。
- `bash status.sh` 看 host/web 两端 SHA：只做文本比对（IN SYNC /
  DIVERGED），不判定先后；先后顺序与契约漂移走
  `node scripts/check-host-compat.mjs` 或 scratch-host workflow 的
  `drift-check`（workflow_dispatch 触发，观测用途、非合并门禁、无定时——
  它只在有人手动触发时跑，从不在 PR/push CI 里跑）。
- 机器不可达时，`check-host-compat.mjs` 明确报 unreachable（不伪装成通过）。
