# scripts/scratch-host-deploy — 宿主机器侧 hook 脚本（SYS-125）

只写进仓库，**不在 CI 跑、不在 Muse VM 上执行**。在 back-instabox 上由部署方
以 `bash <脚本>` 执行（经 gh_kc.py 提交的文件在 git 里是 100644，
不可直接 `./deploy.sh`，一律用 `bash` 调用）。

## 脚本

| 脚本 | 用途 |
| --- | --- |
| `backup.sh [备份目录]` | 部署前备份 live gui-dist，按人工部署材料 §3.1 做清单核对、sha256 对照、可用性校验；不通过即停 |
| `deploy.sh <TARGET_SHA>` | 拉目标镜像 → 停旧容器（保留为 `scratch-host-prev`）→ 起新容器（只读 bind-mount starter）→ 验 /health、/version.json repoSha、契约冒烟 → 通过删旧容器并写部署记录；任一失败停新容器、重启旧容器、写回滚记录；已是目标 SHA 时 no-op |
| `rollback.sh [备份目录]` | 按备份恢复 gui-dist，并重启旧版容器（优先 `scratch-host-prev`；没有时只恢复文件并明确报人工重起命令，不编造旧版） |
| `status.sh` | 打印当前容器镜像 SHA、/version.json、公网 web /api/health 的 sha 与文本比对结论 |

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

- `deploy.sh` 任一冒烟失败时自动回滚（停新容器、重启旧容器、写回滚记录
  `rollback-<时间>-<SHA>.json` 到 `DEPLOY_RECORDS_DIR`）。
- 人工回滚用 `bash rollback.sh [备份目录]`（默认最新备份）；脚本先把 live
  gui-dist 移到带时间戳的残留目录（不直接删），再拷回备份。
- 部署记录 JSON 是部署唯一凭证（时间、hostSha、上版、webSha、镜像 digest、
  健康结果），与 `deploys.log` 的 DEPLOYED 记录互相印证。

## 监控

- 容器自带 HEALTHCHECK（30 秒一轮调 `/health`）；`docker ps` 看
  `(healthy)`。
- `bash status.sh` 看 host/web 两端 SHA；先后顺序与契约漂移走
  `node scripts/check-host-compat.mjs` 或 scratch-host workflow 的
  `drift-check`（workflow_dispatch 触发，观测用途、非合并门禁）。
- 机器不可达时，`check-host-compat.mjs` 明确报 unreachable（不伪装成通过）。
