# G1-U4《故事创作》L01–L06 交付证据

RELEASE-105 / G1 批次 U4，对应课程：

| 课程 | 标题 | 本课重点 | 关卡 |
| --- | --- | --- | --- |
| G1-U4-L01 | 规划三幕故事 | 三幕顺序与三句台词，第三幕回到森林 | 错误实验 / 引导 / 独立练习 / 创意 / 复盘 |
| G1-U4-L02 | 绘制场景草图 | 每场先出现分镜字幕，再切换背景 | 同上 |
| G1-U4-L03 | 给人物分配任务 | 用“换角色”把三句台词真的交给狐狸、兔子、小鸟 | 同上 |
| G1-U4-L04 | 修复对白顺序 | 字幕 → 上场 → 说台词 → 退场 | 同上 |
| G1-U4-L05 | 邀请朋友试玩 | 真实移动、等待后才公布试玩结果；同伴反馈由课堂人工记录 | 同上 |
| G1-U4-L06 | 森林剧场首映 | 三幕、两位演员、河边结尾与结束播报 | 同上 |

## 实现方式

继续复用 U1 建立、U2/U3 扩展的同一套可配置故事课堂（`story-model` / `story-runtime` /
`story-goals` / `story-draft` / `story-contract` / `story-run-adapter` /
`story-lesson-slot` / `story-lesson-stage`），不为本单元复制页面、舞台、运行时或判定器。
本批次增量：

- `g1-u4-story-lessons.ts`：六节课程数据。场景、角色、允许积木、初始程序、预设台词、
  五关与声明式判定全部来自数据；没有写死答案或预制动效。
- `story-goals.ts` 新增三个通用判定：`subtitleBeforeScene`（分镜字幕先于换景）、
  `linesInOrder`（台词顺序）、`actorMoved`（角色真实移动）；同时复用
  `scenesInOrder`、`finalScene`、`fourPartStory`、`enterBeforeSayBeforeExit`、
  `announcementAfterLastMove`、`waitedAtLeast`、`reachedAtLeastX` 等既有判定。
- `story-registry.ts` 注册 U4；U1/U2/U3 数据、L01/L02 原课堂、公共 Blockly 积木与
  序列化均未修改。
- 教学定位：每课独立目标、真实核心积木操作、五级关卡、两种不同亲手练习、
  错误分析与修复、三级提示、真实运行与三层判定（运行 / 目标 / 创意拓展）、保存恢复。
- L05 的“朋友试玩记录”是课堂人工记录任务；程序只检查字幕是否真实出现，
  不伪造同伴反馈，也不声称机器验证了人的意见。

## 教学音频（OPS-059 增量）

沿用 OPS-059 的脚本、晓晓/晓伊声音与语速音高参数。音频计划改为从
`story-registry.ts` 的 `listStoryLessons()` 读取全部 22 节新故事课程，不再逐单元硬编码：

- `scripts/ops-059-audio-source.ts`：29 节既有 V3 课程 + U1 剩余 4 节 + U2 6 节 +
  U3 6 节 + U4 6 节，共 **51 课 / 247 关 / 1532 次音频使用 / 1249 个唯一片段**。
  本次为缺失的 **16 节故事课程新增 369 个片段**；U4 已有 138 个片段和 742 个既有片段
  全部保留，未强制重生成。
- `scripts/ops-059-provider-edge.mjs`：仅新增可选 `OPS059_PROXY` 透传，便于受限网络
  下复用同一 Edge TTS provider；未换 provider、未改声音/参数/manifest 结构。
- `story-lesson-slot.tsx`：任务卡接入既有 `ReadAloudButton`，按
  `lessonId/stepId/task` 精确读取静态音频；缺失时按既有浏览器语音回退，课堂不依赖音频。
- 生成后更新 `public/audio/coach/manifest.json`、`generation-report.json` 与
  `src/features/lessons/voice/coach-audio-index.json`。已有片段保留，不重新生成；
  相同文本按既有哈希去重。
- `coach-audio.test.ts` 的固定 29/137/742 断言改为动态校验，并新增两层独立门禁：
  1. **课程 ID 集合覆盖**：从四个故事单元数据（`G1_U1_REST_LESSONS` /
     `G1_U2_LESSONS` / `G1_U3_LESSONS` / `G1_U4_LESSONS`）以及
     `GRID/EVENT/LAUNCH` 课程 ID 组成期望集合，要求注册表与计划中的课程 ID 集合
     都与期望集合完全相等；不固定写死课程数量，也不只验证计划自身一致；
  2. **任务卡实际匹配**：每一节故事课程的每一关，按任务卡使用的
     `lessonId/stepId/task` 键和原文查找，必须命中已生成的静态 MP3。
  原有逐条覆盖、唯一哈希/文件、manifest/index 一致性、磁盘文件存在与字节数、
  无孤儿 MP3、去重与授权标记检查全部保留。
- 许可与发布边界不变：manifest 仍为 `internal-acceptance-only`、
  `productionApproved=false`；未修改 GitHub Actions workflow。

### G1-U1-L01 / L02 待集成音频需求

实查结论（本分支）：

- **G1-U1-L01**：原课堂可玩，路由走 `StoryEditorSlot` / `LessonWorkspace`，但当前
  未接入 `ReadAloudButton`，manifest 也没有 `G1-U1-L01/...` 键，因此没有静态朗读，
  也没有浏览器语音回退。
- **G1-U1-L02**：只在 `full-catalog-v1.json` 中登记为 `outline_not_playable`；
  `getStoryLesson('G1-U1-L02')` 为 `null`（原课堂只有 L01），故事课堂路由会 404。
  它没有可玩的课堂任务卡，自然也没有音频键。

两课都不在 `story-registry.ts` 的 `listStoryLessons()` 中，本次未改其课程或课堂内容，
也没有把 U3/U4 的片段当作它们的音频。待集成时：L01 需把真实任务/提示文本加入音频
计划并增量生成，再接朗读入口；L02 需先完成真实可玩课程，之后才能按同一方式生成
音频。不能声称这两课已被本次音频覆盖。

### 与 #604（901 个资源）的最终合并方案

- #604 已生成 901 个资源。实查 `origin/codex/g0-u4-blockly` 的
  `apps/web/public/audio/coach/v1`：901 个 MP3，其中 742 个与本分支既有一致，
  159 个为 G0-U4 独有（与本分支新增片段无哈希重叠）。本 PR 不包含、也不重新生成
  G0-U4 音频，保留 #604 的 901 个文件。
- 本 PR 在自身分支上生成 369 个缺失故事片段（U4 的 138 个此前已生成，同样保留）。
- 最终合并时按内容哈希取并集：先合并两边的 `v1/*.mp3` 资源，再用合并后的完整计划
  运行 `node scripts/ops-059-generate-audio.mjs`，由生成器重新计算 manifest/index/report。
  不手工拼接 manifest，不按课程覆盖文件；相同 `text + speaker + voice + rate + pitch`
  只保留一个哈希文件。
- 合并后运行 `--check`：必须 `missingClips=0`、无孤儿 MP3、manifest 与 index 条目一致；
  `productionApproved` 仍保持 `false`。按当前实测："本分支 1249 + G0-U4 独有 159"
  = **1408 个唯一片段**（两边 742 个公共哈希只保留一份）；最终以合并后计划重新生成的
  清单为准。

## 真实测试

### 单元 / 组件（Vitest 4.1.2，Node 22.22.3）

```text
npx vitest run src/features/lessons/story
Test Files  10 passed (10)
Tests       92 passed (92)
```

新增 `g1-u4-runtime.test.ts`（14 条）：L01 缺第三幕 / 补第三幕 / 创意播报；L02 错误背景 /
修正 / 引导字幕先于换景；L03 全狐狸失败 / 两次真实换角色 / 角色表字幕；L04 先说话失败 /
修正 / 引导中间插入；L05 结果过早 / 修正 / 等待-移动-播报 / 真实试玩字幕；L06 缺第三幕 /
补河边幕与结束播报 / 导演的话；六课注册与五关结构。

### 真实 Chrome（Playwright 1.58 + 本机 Chrome）

开发服务 `3401`（本机 3400 已被其他工作区占用）：

```text
G1_E2E_BASE=http://127.0.0.1:3401 npx playwright test \
  tests/e2e/release-105-g1-u4-story.spec.ts --project=desktop
8 passed
```

逐课路径：

1. 打开真实课程路由，原样运行**初始程序**，断言本课自己的失败诊断。
2. 用积木按钮真实补块，或在程序列表真实上移/下移、改场景/台词选择。
3. 再次运行，断言 `通过：` 与真实舞台状态（`data-scene`、角色 x 坐标）。
4. L01 额外：进入引导关、补结尾台词并运行通过；菜单保存 → `已保存到本机` →
   刷新页面恢复关卡与程序。
5. 768×1024 / 375×812（L04）：在单一可见窗格中上移“上场”，真实运行通过。

### 回归与兼容门禁

```text
G1_E2E_BASE=http://127.0.0.1:3401 npx playwright test \
  tests/e2e/release-105-g1-u1-story.spec.ts \
  tests/e2e/release-105-g1-u2-story.spec.ts --project=desktop
```

结果见 PR 描述与 CI；U1/U2 的失败诊断、真实修复、保存恢复与三视口流程未改。

生产构建（Node 20.17.0）与 ESLint 通过。音频门禁：

```text
node scripts/ops-059-generate-audio.mjs --check
npx vitest run src/features/lessons/voice/coach-audio.test.ts
```

## 截图

`docs/product/g1-u4-story/evidence/`：

- `L01-desktop.png` … `L06-desktop.png`（1440×900，真实通过后）
- `L04-768x1024.png`、`L04-375x812.png`（窄屏用程序列表上移上场积木）

## 未完成 / 依赖

- 本 PR 未合并、未部署；课程台账 L01–L06 置 `in_review`，未标 `completed`。
- 堆叠依赖 U3 分支 `codex/g1-u3-story`（PR #607），U3 依赖 U2（#606）、U1（#605）。
- 全量目录中六课仍为 `outline_not_playable`，未做真实儿童试学与教研签字。
- 未修改 GitHub Actions workflow；E2E 接线与最终集成由主 Muse 按 RELEASE-105 统一处理。
- 教学音频为内部验收用途，生产发布前仍需确认服务/声音许可。
