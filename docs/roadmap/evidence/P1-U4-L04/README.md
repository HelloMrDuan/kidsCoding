# P1-U4-L04 关卡保存与恢复：真实浏览器固定课件验收证据

2026-12-25，当前课程源 `apps/web/src/features/python-lab/p1-u4-lessons.ts`，未修改课程源、产品入口、正式开放范围或隔离策略。Chrome for Testing headless 145.0.7632.6 / Pyodide 0.27.7 / pygame-ce 2.4.1。wheel SHA-256 `4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1`。

## 真实验证结果

- 原课件 6/6 固定用例通过，两个错误起点分别 2、1 项失败。新增 8/8 固定边界（最小和最大合法状态、超界分数、负数、非整数、额外字段、数组）通过。
- **不改业务逻辑的实际键盘操作**：在真实 Canvas 中按 `S` 保存 3/120/2，按 `N` 变为 1/0/3，按 `B` 读取非法 JSON 报错但三项保持 1/0/3，按 `L` 恢复 3/120/2。成功与失败截图均可复核，记录状态区 640×38 的原始 RGB SHA-256（另一个状态提示区域独立哈希），不是从预期字符串生成画面。
- `Escape` 协作退出后重开固定 Python 程序，`L` 提示空档非法 JSON、初始状态不变；关闭原页面，在同一浏览器上下文开新页面，仍不继承之前内存快照。该课存档明确只在当前舞台会话，不是学生账号作品或云端进度，不能外推为账户隔离的验收证据。
- 专项负例把异常处理改为错误地修改三项数值，真实图形出现生命 0（状态区哈希变化），恢复原源码后再次按 `B` 维持 1/0/3。证明本测试可发现失败更新覆盖状态的错误。

| 实际操作 | 状态像素哈希（前12） | 状态与反馈 |
|---|---|---|
| [保存 S](saved.png) | `e2196b133652` | 3 / 120 / 2，JSON 存档 |
| [新局 N](new-game.png) | `f36236e2001a` | 1 / 0 / 3 |
| [坏档 B](invalid-preserves-new-game.png) | `f36236e2001a` | 1 / 0 / 3，Invalid JSON |
| [恢复 L](restored.png) | `e2196b133652` | 3 / 120 / 2，Restored |
| [关页重开后 L](reopened-empty.png) | `e2196b133652` | 3 / 120 / 2，Invalid JSON（无旧档） |
| [异常变异](mutation-changed-state.png) | `7d48cac0bd98` | 1 / 0 / 0，错误改变了状态 |
| [恢复源后坏档](recovery-preserves-state.png) | `f36236e2001a` | 1 / 0 / 3，状态保持 |

完整命令实际输出见 `receipt.txt`（本次执行 exit 0）。截图为固定 Pygame 画面，不代表已接入课堂或批准新 UI。

## 复现和继续开发

使用可信本地 checkout，仓库已安装 Node/TypeScript/Playwright/Sharp 依赖及官方 Chrome，本地锁定 wheel；运行 `node docs/roadmap/evidence/P1-U4-L04/fixed-save-probe.mjs`。设置 `PYGAME_WHEEL` 为锁定 wheel、可选 `CHROME_EXECUTABLE` 与 `PROBE_RECEIPT_DIR` 以留存截图。脚本仅用受信任仓库课件，临时环回服务白名单提供所需 Pyodide 资产；不接收学生任意输入代码，不修改 CSP 或权限。关闭浏览器和服务。L04 仍 blocked：真实课堂 Worker 导入、可独立硬停止及重启、账号作品隔离和三端验收均未完成；没有合并、没有部署、没有扩大开放。本提交仅归档证据与台账，不修改产品/工作流，也不触发新的镜像构建。
