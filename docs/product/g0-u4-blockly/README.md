# G0-U4《条件与小游戏》六节课程证据

RELEASE-105 / G0 批次 1，对应课程：

| 课程 | 标题 | 核心概念 |
| --- | --- | --- |
| G0-U4-L01 | 遇到河流怎么办 | 先拉木桥开关，再用“如果木桥已经放下”过河 |
| G0-U4-L02 | 收集三颗松果 | 计数与条件：只有脚下有松果才捡 |
| G0-U4-L03 | 红绿灯过马路 | 状态与条件：信号灯颜色决定能否过马路 |
| G0-U4-L04 | 迷宫找错路线 | 如果前面没有石头和水，就走；否则跳过去 |
| G0-U4-L05 | 救援落单小鸟 | 条件与前提：先拿钥匙，才能开门 |
| G0-U4-L06 | 制作森林毕业冒险 | 顺序、重复与条件综合完成三颗松果冒险 |

## 实现方式

- 复用现有 Blockly V3 公共工作台和 Grid V3 页面，不新建编辑器或替代运行引擎。
- 每课 5 关：错误实验、引导、练习 A、练习 B、创意改造；每关有真实关卡状态、允许积木、三档提示、失败诊断和反思题。
- 执行器在真实网格状态上读写木桥开关、松果计数、信号灯、钥匙/门和 `if_else` 分支，不存在预制答案动画。
- 公共能力的最小扩展仅为 G0 条件课所需：`if_else` 条件积木、`pull_lever`/`pick_pinecone`/`press_signal`、关卡状态与计数、对应舞台素材。

## 真实测试结果（2026-12-01，本工作区）

```text
npx vitest run src/features/lessons/grid/g0-u4-condition-lessons.test.ts
Test Files  1 passed (1)
Tests       66 passed (66)

npx vitest run src/features/lessons/grid src/features/lessons/grid-v3 \
  src/features/lessons/blockly src/features/lessons/v3-unit-context.test.ts \
  src/content/curriculum
Test Files  40 passed (40)
Tests       576 passed (576)

npx eslint <21 changed source/test/script files>
1 warning (pre-existing unused `_e`), 0 errors

Node 20.17.0 production build: exit 0
```

## 真实 Chrome 编辑与运行

规格：`apps/web/tests/e2e/ops-060-g0-u4-real-edit.spec.ts`

每课都从真实课程页打开，按孩子路径操作：

1. 原样运行预置错误程序，真实执行器返回失败与诊断。
2. 清空后用积木面板重新拼装（L04 从素材栏真实拖入条件分支；L06 用“重复 3 次”控件改参数）。
3. 再次运行，断言真实成功判定与舞台状态（木桥放下、松果数量、信号灯变绿、门打开、狐狸所在格）。
4. 进入第二关重新拼装另一条程序并运行通过。
5. 等待真实本机保存，刷新页面，确认关卡、程序与运行结果恢复并再次通过。

附加用例：L02 运行中真实停止、停止后不推进、同一程序再次运行通过；六课逐课验证脚本缩放真实改变画布比例、垃圾桶存在且素材来自本站 `/blockly-media/sprites.png`、无 appspot 外链；L01 真实把积木拖进垃圾桶删除；L01 在 768×1024 与 375×812 完成真实编辑、运行、保存、刷新恢复，并验证平板缩放按钮/手机 44px 触控缩放条和垃圾桶。

```text
npx playwright test tests/e2e/ops-060-g0-u4-real-edit.spec.ts --project=desktop
16 passed (desktop ×6 lessons + workspace chrome ×6 + trash drag + stop + tablet + phone)

npx playwright test tests/e2e/ops-060-g0-u4.spec.ts --project=desktop
3 passed
```

截图（本目录 `evidence/`）：

- `G0-U4-L01-desktop.png` … `G0-U4-L06-desktop.png`（1440×900，第二关真实通过）
- `768x1024.png`、`375x812.png`（同一课真实编辑、保存、刷新恢复）

## CI 首轮实跑结论（HEAD c299d3d3）与音频收口

- 首轮：58 pass / 3 fail / 2 skip。OPS-058 全量矩阵仍断言旧 29 课 / 137 关，已按真实数据更新为 35 课 / 167 关并重新生成矩阵（28 项相关测试本地通过）。
- 其余失败均来自 OPS-059 配音覆盖：新增六课后需 901 个唯一片段，现有 742 条，缺 159 条。
- 2026-12-02 已按 RELEASE-105 补充任务收口：使用原 OPS-059 脚本与原音色只增量生成 159 条，`generated=159 skipped=742 failed=0`；`--check` 全量回查 `availableClips=901 missingClips=0`。manifest、index 与生成报告同步更新，覆盖测试改为从真实课程/音频计划动态推导总数，不再硬编码 29/137/742。证据见 `docs/roadmap/OPS-059-evidence/README.md`。
- 音色提供方、播放器、`usage=internal-acceptance-only` 与 `productionApproved=false` 未改变；人工听感验收仍未完成。
- 本次未修改 GitHub Actions workflow；旧任务名中的 742 由主 Muse 集成时更新。

## 未完成事项

- 未合并、未部署，未标记 `completed`；六课台账为 `in_review`，等待独立审核与 main CI。
- 未新增 GitHub Actions 接线；E2E 接线与最终集成由主 Muse 按 RELEASE-105 统一处理。
- 全量目录中六课仍为 `outline_not_playable`，不代表已发布。
