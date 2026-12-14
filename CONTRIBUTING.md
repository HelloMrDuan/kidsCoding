# 参与贡献 · Contributing

## 先沟通范围

欢迎反馈课程理解困难、无障碍问题、运行错误或文档问题。先搜索 [Issues](https://github.com/HelloMrDuan/kidsCoding/issues) 和 [PR](https://github.com/HelloMrDuan/kidsCoding/pulls)。提交问题时写明课程 ID 或页面、浏览器和视口、操作步骤、预期和实际结果。使用测试账号和匿名素材。安全或隐私问题请走 [安全报告流程](SECURITY.md)。

## 从本地验证到 PR

1. 阅读 [AGENTS.md](AGENTS.md) 和[任务规则](docs/roadmap/11-TASK-EXECUTION-POLICY.md)，先与维护者确认唯一 Task-ID、范围及依赖。从最新 `main` 创建独立分支。涉及共同维护的文件时，先核对[归属说明](docs/roadmap/AGENT-OWNERSHIP.md)。
2. 按 [README](README.md) 安装和启动应用。在 `apps/web` 运行 `npm run lint`、`npm run test:run` 和改动相关的浏览器用例。首次运行需有 Chrome，可执行 `npx playwright install chrome`。提交 UI 改动前阅读 [V2 视觉冻结规范](docs/design/kidscoding-v2/VISUAL-LOCK.md)，并按仓库规则保留真实 Chrome 三断点和正向、失败、恢复证据。
3. 使用 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md)。写明唯一 Task-ID、文件范围、命令和实际结果、CI 链接、风险与回滚方案。课程改动还需对应[教学质量门禁](docs/roadmap/09-TEACHING-QUALITY-GATE.md)。提交者须等待独立审核。合并后按规则补记主分支 CI 和交付证据。

只提交可公开分享且有权使用的素材。不要提交密钥、真实儿童或家长数据、生产导出文件或未经授权的课程资产。

## English

Search existing issues and PRs before opening a new one. Include the lesson ID or page, browser and viewport, and expected and actual behavior. Use synthetic data. For security or privacy concerns, follow [SECURITY.md](SECURITY.md).

Confirm one Task-ID with a maintainer before implementing a change. Start from current `main` on a dedicated branch and follow [AGENTS.md](AGENTS.md). Run the applicable lint, Vitest, and Chrome Playwright checks. Use the [PR template](.github/PULL_REQUEST_TEMPLATE.md) to record scope, commands, observed outcomes, CI links, risks, and rollback. UI and curriculum changes have additional evidence requirements in the [project rules](docs/roadmap/11-TASK-EXECUTION-POLICY.md). An independent reviewer checks the change before merge.
