# KidsCoding · 孩子编程星球

[English](README.en.md) · [在线预览](https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/) · [路线图](ROADMAP.md) · [参与贡献](CONTRIBUTING.md) · [安全报告](SECURITY.md)

[![课程与浏览器检查](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/curriculum-content.yml/badge.svg?branch=main)](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/curriculum-content.yml)
[![任务台账检查](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/task-tracking.yml/badge.svg?branch=main)](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/task-tracking.yml)
[![Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

KidsCoding 是面向儿童的项目式编程学习平台。孩子先预测程序会怎样运行，再搭建积木或编写代码，观察真实结果，找出错误并改做自己的作品。比如，让小狐狸走到目标格，或者给故事角色安排对白和场景切换。家长可以通过进度和作品了解孩子完成了什么。

## 体验课堂

- [图形化启蒙 · 小狐狸认识按钮](https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/learn/grid-lab/G0-U1-L01)
- [故事动画 · G1-U1-L01](https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/learn/story-lab/G1-U1-L01)

以上是预发布体验入口。页面开放状态以预览站当前版本为准。

![真实课堂截图：在 Blockly 编辑器里搭建过桥程序，右侧舞台显示运行结果](docs/product/g0-u4-blockly/evidence/G0-U4-L01-desktop.png)

截图来自已归档的 [G0 条件课 Chrome 实测](docs/product/g0-u4-blockly/README.md)。另见 [G1 故事课堂实拍](docs/product/g1-u1-story/evidence/L03-desktop.png)和[验证记录](docs/product/g1-u1-story/README.md)。截图对应各自的验收版本。

## 课程体系与产品能力

| 学习方向 | 代表性活动 |
| --- | --- |
| 图形化启蒙与故事 | 用 Blockly 练习顺序、条件和事件，让角色移动、对话或切换场景。 |
| Scratch 项目 | 在所支持的课堂里编辑角色脚本，运行舞台并保存作品。 |
| Python | 在浏览器运行代码，查看输出、诊断反馈并修订程序。 |
| 进阶与拓展大纲 | 规划 Web、AI、C++、机器人、网络安全、数学和 STEAM 等方向。 |

课堂提供关卡提示、运行反馈和本机草稿恢复。学习地图、练习、作品和家长中心提供课堂之外的学习入口。运行器和开放范围因课程而异。

## 可核验项目数据

| 指标 | 已核验快照 |
| --- | --- |
| 课程设计规模 | 18 条路线、72 个单元、432 节大纲条目 |
| 单元及组件测试 | `main` CI 执行 4,186 例：4,184 通过、2 预期失败 |
| Chrome 端到端测试 | 同次 CI 的 Blockly 门禁：桌面和移动端合计 83 通过、7 跳过 |
| Pull Request | 635 个 PR，436 个已合并，截至 2026-12-14 查询 |

[统计口径、固定提交和 CI 原始记录](docs/repository-metrics.md)区分课程大纲、工程验证和正式发布。432 是课程设计规模，各课验收进度见[逐课台账](docs/roadmap/lesson-task-register.json)。

## 本地开发与维护

使用 Node.js 20（与 CI 一致），Web 应用位于 [`apps/web`](apps/web)。

```sh
cd apps/web
npm ci
npm run dev
```

打开 [本地开发站](http://localhost:3000)。涉及登录或云端功能时，参照[环境变量示例](apps/web/.env.example)使用开发环境。

项目使用 Vitest、Playwright 和 GitHub Actions。每个 PR 对应一个 Task-ID，保留测试证据并由非作者复核。查看[贡献指南](CONTRIBUTING.md)、[CI 执行规范](docs/engineering/CI-EXECUTION-STANDARD.md)、[产品总纲](docs/roadmap/README.md)和[交付日志](docs/roadmap/TASK-CHANGELOG.md)。

仓库采用 [Apache-2.0](LICENSE) 许可。
