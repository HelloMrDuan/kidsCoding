# G1-U3《事件、条件与变量》L01–L06 交付证据

RELEASE-105 / G1 批次 U3，对应课程：

| 课程 | 标题 | 本课重点 | 关卡 |
| --- | --- | --- | --- |
| G1-U3-L01 | 点击打开宝箱 | 真实宝箱点击事件触发“打开”，重复打开会被判定 | 错误实验 / 引导 / 独立练习 / 创意 / 复盘 |
| G1-U3-L02 | 判断是否拿钥匙 | 先改变 hasKey，再由门判断是否放行 | 同上 |
| G1-U3-L03 | 记录得到的星星 | 收集事件让 score 真实增加，三颗星星对应 3 分 | 同上 |
| G1-U3-L04 | 碰到障碍停下来 | 朝东撞石头，碰撞后速度变 0、不再移动 | 同上 |
| G1-U3-L05 | 按钮切换白天黑夜 | 连续两次真实点击，sceneMode 夜晚 → 白天 | 同上 |
| G1-U3-L06 | 互动故事分支 | choice 变量控制“就/否则”分支，进入河边或山洞 | 同上 |

## 实现方式

继续复用 U1 建立、U2 扩展的同一套可配置故事课堂（`story-model` / `story-runtime` /
`story-goals` / `story-draft` / `story-contract` / `story-run-adapter` /
`story-lesson-slot` / `story-lesson-stage`），不为本单元复制页面、舞台或运行时。
本批次只做必要的共享增量：

- `g1-u3-story-lessons.ts`：六节课程数据。角色、道具（宝箱/钥匙/门/星星/石头/按钮）、
  允许积木、初始程序、五关与声明式判定全部来自数据；运行结果由学生搭出的积木产生。
- `StoryStep.requiredClicks`：关卡声明本关需要的真实点击次数（L01/L02 为 1，L05 为 2）。
  运行适配器累计真实点击，达到次数后才执行并判定；没有点击时返回 `not_clicked`，
  不会伪造点击、不会预播答案。
- `StorySim.clicks` 与多点击模拟：每次真实点击执行一次程序，并把上一次点击后的状态
  带入下一次执行。L05 因此可以真实做到“第一次点夜晚、第二次点回白天”，而不是把
  最终背景写死；条件 `scene_night` 第二次读取到的是上一轮真实状态。
- 新增判定 `finalScene`，并复用现有 `clickedProp`、`variableIs`、`scoreAtLeast`、
  `doorOpenedAfterKey`、`collisionStopped`、`chestOpenedOnce`、`branchTaken`、
  `atLeast`；L05 的“中途真的变成夜晚”读取真实事件序列。
- 公共 Blockly 积木、序列化与旧课程未改；L01/L02 原课堂文件未改；U1/U2 课程数据未改；
  注册表同时注册 U1、U2、U3。
- 教学定位：每课都有独立目标、真实核心积木操作、五级关卡、两种不同亲手练习、
  错误分析与修复、三级提示、真实运行与分层判定、保存恢复；没有静态动画或预设答案。

## 真实测试

### 单元 / 组件（Vitest 4.1.2，Node 22.22.3）

```text
npx vitest run src/features/lessons/story
Test Files  9 passed (9)
Tests       78 passed (78)
```

新增 `g1-u3-runtime.test.ts`（12 条）：L01 重复打开失败 / 单次打开通过 / 未点击不判过、
L02 先开门失败与正确顺序、L03 两颗星 2 分与第三颗 3 分、L04 走偏不碰撞 / 朝东碰撞停住 /
两段移动第二段碰撞、L05 单击不够两次点击不判过 / 两次点击夜晚→白天 / 两个分支都设白天
时 `never_night`、L06 河边与山坡两条真实分支、六课注册与五关结构。

### 真实 Chrome（Playwright 1.58 + 本机 Chrome）

规格：`apps/web/tests/e2e/release-105-g1-u3-story.spec.ts`（开发服务 3400，构建服务由
主 Muse 集成 CI 时接线）。

```text
G1_E2E_BASE=http://127.0.0.1:3400 npx playwright test \
  tests/e2e/release-105-g1-u3-story.spec.ts
16 passed（desktop + mobile 两个项目）
```

逐课路径：

1. 打开真实课程路由，原样运行**初始程序**，断言本课自己的失败诊断。
2. 在真实舞台道具上点击（L01 宝箱、L05 按钮两次），不是模拟事件。
3. 用积木按钮真实补块，或在程序列表中真实改朝向/坐标值/变量值/分支选项。
4. 再次运行，断言 `通过：` 与舞台真实状态（`data-clicked`、`data-collided`、
   `data-scene`、角色坐标）。
5. L01 额外验证：进入引导关、真实补块并点击通过；菜单保存 → `已保存到本机` →
   刷新页面恢复关卡与程序。
6. 768×1024 / 375×812（L05）：错误分支失败 → 程序列表把“否则”改为夜晚 → 连续两次真实点击 → 回到白天并通过。

### 回归与兼容门禁

```text
G1_E2E_BASE=http://127.0.0.1:3400 npx playwright test \
  tests/e2e/release-105-g1-u1-story.spec.ts \
  tests/e2e/release-105-g1-u2-story.spec.ts --project=desktop
14 passed
```

U1 L03–L06 与 U2 L01–L06 的失败诊断、真实修复、保存恢复与三视口流程未回归。
`npx vitest run src/features/lessons/story` 的 U1/U2 运行时与判定测试继续通过。
生产构建（Node 20.17.0）与 ESLint 通过。

## 截图

`docs/product/g1-u3-story/evidence/`：

- `L01-desktop.png` … `L06-desktop.png`（1440×900，真实通过后）
- `L05-768x1024.png`、`L05-375x812.png`（窄屏用程序列表修正分支值，再真实点击两次）

## 未完成 / 依赖

- 本 PR 未合并、未部署；课程台账 L01–L06 置 `in_review`，未标 `completed`。
- 堆叠依赖 U2 分支 `codex/g1-u2-story`（PR #606），U2 又依赖 U1（PR #605）；
  未合并前本 PR 以 U2 分支为基。
- L02 原课堂依赖未合并 PR #530；U1 故事课堂依赖 #604 的 if/else 语义。
- 远端 `muse-a/g1-u2-l01` … `l06`（PR #281–#286）是另一套并行设计稿，与本分支无文件
  重叠；未使用、未复制、未关闭、未合并。
- 教学配音：G0-U4 音频收口在未合并 PR #604；本 PR 不复制其 manifest/测试改造，
  待 #604 合并后按同一计划增量生成。
- 未修改 GitHub Actions workflow；E2E 接线与最终集成由主 Muse 按 RELEASE-105 统一处理。
- 全量目录中六课仍为 `outline_not_playable`，未做真实儿童试学与教研签字。
