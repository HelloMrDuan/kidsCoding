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
