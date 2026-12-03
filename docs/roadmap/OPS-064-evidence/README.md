# OPS-064 G1 课后练习验收证据

日期：2026-12-03
分支：`codex/post-practice-g1`
基底：`origin/main` head `00e69d2b`（已合并 G1-U1～U4 课程 #605～#608、#609）；本地工作树合并提交 `d81e24d1`
课程依赖：全部已合并，无未合并 G1 课程依赖
环境：Windows 11、Node 20.17.0（E2E）、Node 22.22.3（Vitest/tsc）、真实 Chrome（Playwright `channel=chrome`）、`next build` + `next start` 生产服务器 `127.0.0.1:3503`。

## 覆盖范围（G1 24 课 / 72 题 / 4 项目）

- G1-U1-L01：3 题（基础 / 进阶 / 创作），沿用课堂自有判定与 L01 舞台。
- G1-U1-L02：3 题，复用 `judgeTurnTakingProgram`，练习只换期望对白与角色顺序。
- G1-U1-L03～L06、G1-U2-L01～L06、G1-U3-L01～L06、G1-U4-L01～L06：共 20 课 × 3 题，复用共享故事引擎 `judgeStory` 在源课程真实 `simulateStory` 上判定；不复制课程数据、不新建平行引擎。
- 单元综合项目：`G1-U1`～`G1-U4` 共 4 个，均登记 `storyExercise`，与练习共用共享运行器，作品写入既有作品中心。
- 基础 = 独立巩固；进阶 = 真实错误修复；创作 = 开放目标 + 客观必要约束。所有练习目标与课堂目标使用不同检查 id，并通过单测证明 starter 不是答案、反例按真实引擎失败。

## 未覆盖与依赖（如实记录）

本批没有未合并的 G1 课程依赖，也没有复制未合并课程或建立平行故事引擎。已合并的依赖：

- #605 `codex/g1-u1-story`
- #606 `codex/g1-u2-story`
- #607 `codex/g1-u3-story`
- #608 `codex/g1-u4-story`
- #609 `codex/g3-trace-cleanup`（当前 main）

## 数据与真实引擎测试

```bash
cd apps/web
node_modules/.bin/vitest run src/features/practice
```

结果：`Test Files 6 passed (6)`、`Tests 36 passed (36)`。其中本批新增：

- `g1-story-practice.test.ts`（10 条）：23 课/69 题 id 唯一；除 L02 对白外每题都能解析到真实源课程关卡；练习目标 id 与课堂不同；参考解逐题真实通过（含 `requiredClicks` 点击类）；starter 不是答案且 starter 真实失败；反例按约定失败码失败；4 个单元项目登记、参考解通过、starter 失败。
- `practice-storage.test.ts`（3 条）：故事积木下拉字段、条件、`body/bodyB/then/else/elseBody` 保存后完整恢复；旧扁平草稿继续可读；畸形字段整份拒绝而不是静默丢失。

## 真实浏览器测试

```bash
cd apps/web
next build --webpack
next start --hostname 127.0.0.1 --port 3503

PRACTICE_E2E_BASE=http://127.0.0.1:3503 node_modules/.bin/playwright test \
  -c playwright.practice-g1.config.ts --reporter=line
```

结果：新增共享练习 `7 passed (50.4s)`；原 L01 回归 `6 passed (42.0s)`。共 13 条真实 Chrome 用例。

- L02 对白：starter 真实 `missing_line`；用真实积木面板重拼“切兔子 → 你好 → 切狐狸 → 很高兴见到你”后通过；停止隐藏通过态、重跑再通过；提示逐层展开；刷新恢复后重跑通过；只写 `kids-post-practice-v1:` 键，未写 `kidscoding-draft:`。
- U3 点击：starter 真实点击宝箱后得到 `no_run`；只加开箱得到 `wrong_click_order`；重拼“点击 → 字幕 → 开箱”并真实点击宝箱后通过。判定发生在真实舞台点击之后。
- U2 坐标：starter 真实 `wrong_path`；恢复含 `DX/DY` 下拉字段的本机草稿后真实通过；再次刷新恢复后重跑仍通过（证明字段经保存/解析路径未丢失）。
- U1 单元项目：项目页真实运行通过、保存状态为 `saved`，作品名出现在 `/learn/portfolio`。
- 桌面 1440×900 / 平板 768×1024 / 手机 375×812：共享练习页与单元项目页均无横向溢出（`scrollWidth - innerWidth <= 1`）。

环境说明：本机 G1 工作树 dev server 编译该页时出现 Next `Jest worker encountered 2 child process exceptions`（同一 `node_modules` 的 G2 工作树 dev server 正常）；`next build --webpack` 成功且无编译错误，故 E2E 使用生产构建 `next start` 完成，未以 dev 模式结果替代验收。

## 截图

| 文件 | 内容 |
| --- | --- |
| `G1-U1-L02-basic-desktop-passed.png` | L02 对白练习真实通过 |
| `G1-U3-L01-basic-desktop-passed.png` | U3 点击练习真实点击后通过 |
| `G1-U2-L03-basic-desktop-passed.png` | U2 坐标练习恢复字段草稿后通过 |
| `G1-U1-project-desktop-passed.png` | U1 单元项目真实运行通过 |
| `G1-U1-project-desktop.png` / `-tablet.png` / `-phone.png` | 单元项目三断点 |
| `G1-U4-L01-desktop.png` / `-tablet.png` / `-phone.png` | 共享练习三断点 |
| `G1-U1-L01-*.png` | 原 L01 三题型与三断点回归 |

## CI

PR #612：https://github.com/HelloMrDuan/kidsCoding/pull/612
Run `47061412462`（2026-12-03）：`config-check` pass（26s）、`build` pass（3m55s）、`test` pass（3m40s）、`e2e-blockly (mobile gate)` pass（6m10s）；`wake-machine` 按配置 skipping。以上为实际 Checks 结果，未将 pending/skipping 记为通过。

## 说明

- 练习草稿键 `kids-post-practice-v1:<owner>:<lessonId>_<kind>`，单元项目为 `...:G1-U1_project`，与课程草稿 `kidscoding-draft:`、课程进度完全分开。
- 保存路径 `practice-storage.cleanBlocks` 已扩展为保留故事积木的 `fields/condition` 与全部分支；旧扁平草稿保持兼容，畸形字段整份拒绝。
- 共享运行器复用课程舞台组件；点击类关卡监听舞台真实 `kc-story-click` 后才运行判定，不存在模拟点击或预置答案。
- lint：本批改动/新增文件 0 错误；tsc 过滤本批文件 0 错误（仓库其余既有 `.mjs` 声明错误与本批无关）。
