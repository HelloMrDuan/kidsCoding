# OPS-059 教学自然情感配音（静态 MP3）

状态：`in_review`。面向 29 节 Blockly V3 课程 / 137 个真实关卡，共 982 条教学语句、742 个唯一音频片段。

## 1. 使用授权状态（必须先读）

- 本批次音频仅用于**内部产品验收与试听**，manifest 中标记为
  `usage: "internal-acceptance-only"`、`productionApproved: false`。
- Edge-TTS 内部试听通过**不等于**商业使用授权通过。正式发布前必须由项目负责人核实
  Microsoft Edge 朗读服务、edge-tts 工具及生成音频在生产产品中的使用授权。
- 不得把非公开免费端点当作生产实时 TTS 服务；本项目只交付预生成静态文件，运行时
  不调用任何付费或非公开 TTS 接口。
- `public/audio/coach/` 是生成目录，SYS-105 课程素材门禁不把批量 MP3 当作逐件
  课程素材扫描；授权状态以 `manifest.json` 的 `usage` / `productionApproved` 为准。

## 2. 声音与场景

| 场景 | 说话人 | 声音 | 语速 / 音高 |
| --- | --- | --- | --- |
| 课程开场 | 晓晓 | `zh-CN-XiaoxiaoNeural` | `+2% / +2Hz` |
| 当前关任务 | 晓晓 | `zh-CN-XiaoxiaoNeural` | `-4% / -2Hz` |
| 三层提示 | 晓晓 | `zh-CN-XiaoxiaoNeural` | `-4% / -2Hz` |
| 错误提醒 / 错误实验 | 晓晓 | `zh-CN-XiaoxiaoNeural` | `-6% / -3Hz` |
| 思考问题 / 好奇提问 | 晓伊 | `zh-CN-XiaoyiNeural` | `+2% / +3Hz` |
| 完成鼓励 / 创意引导 | 晓伊 | `zh-CN-XiaoyiNeural` | `+6% / +5Hz` |

音频只取真实教学数据：`opening`、`task`、`question`、`hint`、`error`、
`completion`、`creative`。没有教学文本的场景不造音频。

## 3. 生成

```powershell
# 只列清单，不生成
D:\soft\nvm\v22.22.3\node.exe scripts/ops-059-generate-audio.mjs --dry-run

# 检查已有文件（不生成缺失项）
D:\soft\nvm\v22.22.3\node.exe scripts/ops-059-generate-audio.mjs --check

# 生成缺失/变更的片段；已存在且校验通过的会跳过
$env:OPS059_PYTHON="C:\path\to\venv\Scripts\python.exe"
D:\soft\nvm\v22.22.3\node.exe scripts/ops-059-generate-audio.mjs --concurrency=4 --retries=2

# 只重生成某一课/某一类，供调试（仍写完整 manifest）
... --only=G0-U1-L01
... --only=hint --force

# 删除不在当前清单中的孤儿 MP3
... --prune
```

生成器要求：

- Node 20 或 22；Python 环境安装 `edge-tts`（本机已用于内部生成）。
- `ffprobe` 可用时逐个校验 MP3 可解码且非空；缺失 ffprobe 会明确报告，不伪造通过。
- `--force` 重生成选中项；`--limit` 限制本次最多生成数；失败默认重试 2 次。
- 支持中断后重跑：已存在且 hash/文件有效的片段直接跳过。

## 4. 去重与增量

缓存键为：

```
sha256(text | speaker | voice | rate | pitch | generatorVersion)
```

- `text` 是经 `speakable-text.ts` 归一化后的实际朗读文本（去 emoji、去“（第 N 层）”、
  把 `→` 读作“然后”、合并空白）。
- 同一哈希只生成一个文件：`public/audio/coach/v1/<hash 前 24 位>.mp3`。
- 982 条语句中大量重复（同一提示/诊断在多关复用），当前去重为 742 个片段。
- 文本、音色或生成器版本变化会得到新哈希，只新增/替换受影响片段；旧文件由
  `--prune` 清理。
- manifest 始终记录全部 982 条语句，不只记录本次 `--only` 的条目。

## 5. 目录与 manifest

```
apps/web/
  scripts/ops-059-audio-source.ts        # 从真实课程/StepCoach 派生 982 条源
  scripts/ops-059-generate-audio.mjs     # 批处理、校验、manifest
  scripts/ops-059-provider-edge.mjs      # Edge 提供方（可替换）
  public/audio/coach/manifest.json       # 完整审计清单（982 条）
  public/audio/coach/generation-report.json
  public/audio/coach/v1/*.mp3            # 静态音频
  src/features/lessons/voice/
    coach-audio-index.json               # 运行时精简索引（仅 5 字段，随生成器更新）
    speakable-text.ts                    # 朗读文本归一化
    coach-opening.ts                     # 开场文本（标题 + 课程真实故事/目标）
    coach-audio.ts                       # 索引查找、来源判定
    read-aloud.tsx                       # 共享单例播放器 + 按钮
```

manifest 是完整审计记录：`audioKey`、`lessonId`、`stepId`、`category`、`speaker`、
`text`、`voice`、`rate`、`pitch`、`hash`、`file`、`bytes`、`durationSeconds`、
`available`。客户端只打包 `coach-audio-index.json`（`audioKey`、`speaker`、
`category`、`text`、`file`），避免把 hash、音色、时长等审计字段发到每个课程页面；
MP3 仍然只在儿童点击时按需请求。

## 6. 玩家行为

- 优先静态 MP3；按 `audioKey` → 完全相同文本 → 最长包含文本 查找。
- 一个模块级播放会话：任何新教学音频开始前先停止上一条；切换关卡或离开课程时停止。
- 提示音频只在对应层已展开后渲染按钮；未展开的提示没有按钮，不会泄露答案。
- 静态文件 404/解码失败/自动播放被拒时，回退 `SpeechSynthesis`；两者都不可用时按钮
  不出现，课程正常运行。
- 播放器不触碰 Web Audio，森林节奏鼓点与真实运行机制不受影响。
- 播放器不自动播放；所有播放由儿童点击触发，符合浏览器自动播放限制。

## 7. 替换 TTS 提供方

`ops-059-provider-edge.mjs` 只实现通用的：

```js
createProvider(env) -> { info, synthesize({ text, voice, rate, pitch, outputPath }) }
```

Azure Neural TTS、CosyVoice 等只需新增同形状的 provider 并加进 `providers` 映射；
manifest、文件名、播放器与课程界面不需要改。正式生产使用前必须完成第 1 节的授权核实。

## 8. 扩展到 432 节课程

源清单函数以真实 lesson/coach 数据为输入，不写死 29 节数量。新增课程只要进入
Grid/Event/Launch 的真实课程列表，`buildAudioSourcePlan()` 会自动纳入；重新跑
`--dry-run` 查看增量，再跑生成器即可。未变化片段因内容哈希相同全部跳过。

## 9. 手工验收

自动化测试只能证明清单、去重、查找、回退与播放会话正确，不能替代人工听感。验收时必须：

1. 真实构建后逐课听开场、任务、问题、三层提示、错误提醒、完成鼓励。
2. 确认提示只在展开后出现，且不读后续关/完整答案。
3. 切换关卡、返回课程列表，确认上一条音频立即停止。
4. 断网或临时移走一个 MP3，确认回退浏览器朗读；再关掉浏览器语音，确认课程仍可学习。
5. 播放森林节奏课鼓点，确认教学音频不会打断或改变鼓点机制。

## 10. 定向整改（2026-11-29）

### Blockly 图标与内置音效

真实 Chrome 复现：`/studio/blockly/launch/lesson-03-forest-story` 的原生缩放/复位/垃圾桶图标
显示为绿色模糊块，`click.mp3`、`disconnect.mp3`、`delete.mp3` 请求失败。根因不是 OPS-059
代码，而是本地服务曾直接用 `next build --webpack` 重建 `.next`，绕过了 `package.json` 的
`prebuild`，导致被 `.gitignore` 忽略的生成目录 `apps/web/public/blockly-media/` 不存在。
Blockly 的 `media: BLOCKLY_MEDIA_PATH`（`/blockly-media/`）因此 404。

- CI 使用 `npm run build`，会自动执行 `prebuild`（`copy-blockly-media.mjs`，16 个文件）。
- `deploy/Dockerfile.web` 同样执行 `npm run build` 并把 `/app/public` 带入运行镜像。
- 修复方式：先执行仓内 `npm run prebuild` 生成 `public/blockly-media/`，再用
  `npm run build` 重建并重启 3100；不隐藏图标、不关闭音效、不删除资源、不屏蔽控制台。
- 修复后真实 Chrome（1440×900 / 768×1024 / 375×812）：`sprites.png` 200 image/png；
  `click.mp3`、`disconnect.mp3`、`delete.mp3` 200 audio/mpeg；三个音频均
  `decodeAudioData` 成功，AudioContext 为 running；拖积木进垃圾桶后主工作区积木数
  2 → 1，删除时 `click` 与 `delete` 缓冲真实 `start`。桌面/平板原生缩放 0.9 → 1.08 →
  0.9（复位）；手机按 V2 冻结规则隐藏原生缩放，使用既有 `kc-v3-touch-zoom`，
  同样 0.9 → 1.08 → 0.9。证据见 `docs/roadmap/OPS-059-evidence/blockly-after-*`。
- 浏览器扩展来源排查：源码、`.next/static`、Blockly 包内均无 `v2_upload`；干净
  Playwright Chrome 无该请求或失败。用户 DevTools 中的 `v2_upload`、`kv` 不属于本产品，
  判定为浏览器扩展请求；未在产品侧做任何屏蔽。

### EDU-105 旧测试适配

`tests/e2e/grid-lab.spec.ts` 的 EDU-105 原先只断言 `SpeechSynthesis`。OPS-059 改为静态
优先后，该用例改为拦截 `**/audio/coach/v1/**` 强制走浏览器朗读，并保留原中文任务与
诊断内容断言：`这次钥匙在上面一排…`、`问题出在第 4 块…`。同时轮询等待任务与反馈两条
MP3 请求都被拦截、两条朗读真正入队，证明回退路径确实发生，而不是放宽断言。OPS-059
专用静态播放测试不变。

### CI 集成缺口

`.github/workflows/` 目前没有 OPS-059 专用 Job：11 条 `tests/e2e/ops-059-coach-audio.spec.ts`
与 742 个 MP3/manifest 完整性审计未进入正式 CI。建议主 Muse 在 SYS-108 框架内另立任务，
按真实套件耗时增加显式文件清单分片，不修改现有 workflow 规则。

本地命令（Node 20）：

```powershell
npm run prebuild
npm run build
npx playwright test tests/e2e/ops-059-coach-audio.spec.ts --project=desktop
npx playwright test tests/e2e/grid-lab.spec.ts --project=desktop --workers=2 --grep "OPS-052|OPS-053|OPS-054|EDU-105"
```

## 11. 语音入口全局收口（2026-11-29）

用户反馈《森林里的第一次见面》底部“第 1 关已完成，开始下一关吧！”旁的“听提醒”
仍用浏览器/非验收音色。根因不是课程单独配音，而是 `launch-v3-slot.tsx` 给所有
`notice` 状态文案（关卡完成、保存、导入、完成失败等）都渲染了 `ReadAloudButton`；
这些文案没有静态教学片段，点击后只能走 `SpeechSynthesis`，与晓晓/晓伊音色不一致。

### 统一规则

保留自然配音（晓晓/晓伊静态 MP3）的教学入口：

- 课程开场、当前关任务；
- 思考问题（`StepCoachCard`）；
- 三级提示（仅在对应层展开后）；
- 教学诊断（运行错误/成功反馈）；
- 创意引导（创意提示）；
- 通关鼓励（整课完成卡片）。

取消朗读、只保留文字的非教学入口：

- 关卡完成/切换通知、保存通知、导入提示、完成失败等 `notice` 状态；
- 舞台区重复展示的同一思考问题。

Grid/Event/Launch 仍全部通过共享 `ReadAloudButton` + `readAloud.tsx` 单例播放器；
本次只删除非教学调用和重复调用，没有逐课打补丁，也没有新增平行朗读实现。
`SpeechSynthesis` 只保留在共享播放器内部，作为静态 MP3 加载/解码/播放异常时的降级，
不再是任何状态提醒的默认声音。

### 具体改动

- `launch-v3-slot.tsx`：`launch-v3-notice` 改为纯文本 `role="status"`，移除
  `launch-read-notice`（“听提醒”）；任务、StepCoachCard、整课完成入口不变。
- `grid-v3-stage.tsx` / `event-v3-stage.tsx`：移除舞台预测区的
  `grid-read-instruction` 按钮；同一问题由任务区 `StepCoachCard` 提供唯一的朗读入口，
  舞台文字和选项保持不变。课后“想一想”反思同样没有已验收的静态片段，保留文字与选项，
  移除 `grid-read-reflection`，避免默认落到浏览器语音。
- 旧课堂 `grid-lab.tsx` / `event-lab.tsx` 的任务、反馈、反思朗读均为教学内容，保留；
  这些旧入口对已登记 V3 课程 308 跳转到新工作台，不再暴露给 29 节正式课程。
- 未重新生成任何 MP3，未更换音色，未改教学文案、运行/判定、进度/奖励、草稿或作品机制。

### 定向测试

- `launch-v3-slot.test.tsx` 新增：注入 `speechSynthesis` 后，教学任务按钮存在；
  状态通知出现时没有 `launch-read-notice`，也没有“听提醒”按钮。
- `ops-059-coach-audio.spec.ts` 对 Grid/Event/Launch × 桌面/平板/手机断言：
  所有 `听提醒|通知|保存|状态|切换` 按钮为 0；Grid/Event 舞台重复问题按钮为 0，
  `StepCoachCard` 问题朗读仍可见；Launch 状态通知出现后仍为纯文本；
  核心任务/提示静态播放、回退与切关停止继续通过。
- 本地真实构建（Node 20）+ 3100 生产服务：OPS-059 12/12 通过（含 lesson-03
  “第 1 关已完成”定向用例）；受影响单元套件
  `voice / step-coach-card / grid-v3 / event-v3 / launch-v3` 20 文件 329 条通过；
  `launch-v3-slot.test.tsx` 59 条通过；ESLint 改动文件 0 错误。定向证据：
  `docs/roadmap/OPS-059-evidence/launch-notice-no-read-button.png`（通知文字仍在，
  旁边没有“听提醒”按钮）。
