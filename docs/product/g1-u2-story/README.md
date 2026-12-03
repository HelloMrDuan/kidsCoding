# G1-U2《坐标与运动》L01–L06 交付证据

RELEASE-105 / G1 批次 U2，对应课程：

| 课程 | 标题 | 本课重点 | 关卡 |
| --- | --- | --- | --- |
| G1-U2-L01 | 认识舞台坐标 | x 控制左右、y 控制上下；先到 (60,0) 再到 (60,40) | 错误实验 / 引导 / 独立练习 / 创意 / 复盘 |
| G1-U2-L02 | 移动到目标点 | 负数 x 在舞台左边；到达 (-80,20) | 同上 |
| G1-U2-L03 | 让角色沿路走 | 三段相对位移：向右 80 → 向上 40 → 向右 20 | 同上 |
| G1-U2-L04 | 快慢不同的追逐 | 同时出发，速度 4 的用时为速度 2 的一半 | 同上 |
| G1-U2-L05 | 角色朝向与旋转 | 正方形路线四次 90° 转向后回到东 | 同上 |
| G1-U2-L06 | 小兔子运动会 | 出发口令 → 计时 → 到达终点 → 结果播报 | 同上 |

## 实现方式

复用 U1 建立的一套可配置故事课堂（`story-model` / `story-runtime` / `story-goals` /
`story-draft` / `story-contract` / `story-run-adapter` / `story-lesson-slot` /
`story-lesson-stage`），不为本单元复制页面或运行时。本批次只做必要的共享增量：

- `g1-u2-story-lessons.ts`：六节课程数据。角色、背景、允许积木、初始程序、五关与
  声明式判定全部来自数据；真实运行由学生搭出的积木产生，没有预制动效或答案播放。
- 舞台新增**课程可选**的坐标网格（`showGrid`）与计时器（`showClock`），默认关闭，
  U1 课程与其他模块的舞台不显示；角色节点暴露真实 `data-x/data-y/data-rotation`，
  比赛舞台显示以毫秒模拟时间换算的“计时 x.x 秒”。
- 程序列表（“调整积木顺序和选项”）现在会进入“同时开始”的双角色通道与条件分支，
  因此可以真实调整某一位选手的速度，而不是只能改顶层积木；行内新增台词下拉，
  可直接改字幕/旁白/播报的预设台词。U1 的平铺程序索引保持不变。
- 公共 Blockly 只做增量：`x 增加 / y 增加` 的选项增加 `80`，旧课程序列化与视觉不变。
- 新增判定：`finalHeading`、`sameTimeDoubleDisplacement`、`announcementBeforeFirstMove`、
  `announcementAfterLastMove`、`waitedAtLeast`、`reachedAtLeastX`，全部读取真实事件/帧。
- L01/L02 原课堂文件未改；U1 课程数据未改；注册表同时注册 U1、U2。
- 教学定位：每课都有独立目标、真实核心积木操作、五级关卡、两种不同亲手练习、
  错误分析与修复、三级提示、真实运行与分层判定、保存恢复；未做静态动画或预设答案。

## 真实测试

### 单元 / 组件（Vitest 4.1.2，Node 22.22.3）

```text
npx vitest run src/features/lessons/blockly src/features/lessons/story \
  src/features/lessons/workspace src/features/lessons/grid-v3 \
  src/features/lessons/event-v3 src/features/lessons/launch-v3
Test Files  59 passed (59)
Tests       664 passed (664)
```

新增 `g1-u2-runtime.test.ts`（7 条）：L01 先 y 后 x 错过 (60,0) 与修复、L02 负坐标、
L03 三段位移、L04 同速失败 / 速度 4 与 2 的用时关系、L05 三次转向停在 270° 与第四次
回到 0°、L06 结果早播失败与重排通过、六课注册与五关结构。

### 真实 Chrome（Playwright 1.58 + 本机 Chrome）

规格：`apps/web/tests/e2e/release-105-g1-u2-story.spec.ts`（开发服务 3300，构建服务由
主 Muse 集成 CI 时接线）。

```text
G1_E2E_BASE=http://127.0.0.1:3300 npx playwright test \
  tests/e2e/release-105-g1-u2-story.spec.ts --project=desktop
8 passed
```

逐课路径：

1. 打开真实课程路由，原样运行**初始程序**，断言本课自己的失败诊断。
2. 用积木按钮真实补块，或在程序列表中真实改坐标/顺序/速度/台词（不是预制答案）。
3. 再次运行，断言 `通过：` 与舞台真实坐标/朝向/计时。
4. L01 额外验证：进入第二关；菜单保存 → `已保存到本机` → 刷新页面恢复第二关与
   四块程序。
5. 768×1024 / 375×812：同一套真实运行、修复、通过流程，坐标网格可见。

### U1 回归与兼容门禁

```text
G1_E2E_BASE=http://127.0.0.1:3300 npx playwright test \
  tests/e2e/release-105-g1-u1-story.spec.ts --project=desktop
6 passed
```

U1 L03–L06 的失败诊断、补块/改场景、停止重跑、保存恢复、三视口全部未回归。
`story-runtime.test.ts` 8 条继续通过（含 detached validator 与初始程序回退）。
生产构建（Node 20.17.0）与 ESLint 通过。

## 截图

`docs/product/g1-u2-story/evidence/`：

- `L01-desktop.png` … `L06-desktop.png`（1440×900，真实通过后；L01 显示坐标网格）
- `L01-768x1024.png`、`L01-375x812.png`

## 未完成 / 依赖

- 本 PR 未合并、未部署；课程台账 L01–L06 置 `in_review`，未标 `completed`。
- 堆叠依赖 U1 分支 `codex/g1-u1-story`（PR #605）；U1 未合并前本 PR 以该分支为基。
- L02 原课堂依赖未合并 PR #530；U1 故事课堂依赖 #604 的 if/else 语义（未合并时
  课程数据本身不依赖其代码）。
- 远端 `muse-a/g1-u2-l01` … `l06`（PR #281–#286，2026-10-30）是并行 Python 设计稿，
  与本分支无文件重叠；未使用、未复制、未关闭、未合并。
- 教学配音：G0-U4 音频收口在未合并 PR #604；本 PR 不复制其 manifest/测试改造，
  待 #604 合并后按同一计划增量生成。
- 未修改 GitHub Actions workflow；E2E 接线与最终集成由主 Muse 按 RELEASE-105 统一处理。
- 全量目录中六课仍为 `outline_not_playable`，未做真实儿童试学与教研签字。
