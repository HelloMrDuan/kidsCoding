# OPS-077 × OPS-059 G0 坐标 1 基化配音验收证据

日期：2026-12-06
仓库：`HelloMrDuan/kidsCoding`
目标 PR：#636（OPS-077，分支 `ops-077-coordinates`）
集成基底：`97725540`
本次 handoff 分支：`codex/ops-077-coach-audio`
工作树：`C:\Users\段治军\Documents\ChatGPT\kids\kids-ops077-audio`

## 范围与完整扫描

#636 把 G0 面向孩子的“第 N 格”统一改为 1 基。为避免漏改或多改，本次没有按文本猜范围，而是在两个提交上分别执行真实的 `buildAudioSourcePlan()`：

- 基线：`726ca855`（#636 的 merge-base）
- 目标：`97725540`（#636 当前 head）

两次计划均为 57 课 / 277 步 / 1,734 条有声 occurrence。按 `audioKey` 逐条比较后，只有 7 条朗读文本发生变化，无新增、无删除。完整差异见 `spoken-text-diff.json`。

#636 里其余坐标文案（练习提示、场景描述等）属于 UI 显示层，不在 OPS-059 静态配音计划内，因此不需要重新录音。精确朗读范围：`audio-keys.txt`。

| audioKey | 类别 | 旧朗读 | 新朗读 |
| --- | --- | --- | --- |
| G0-U4-L01/pull-and-cross/task | task | 开关就在第一格…… | 开关就在第二格…… |
| G0-U4-L01/pull-and-cross/hint-1 | hint | 走到第一格以后…… | 走到第二格以后…… |
| G0-U4-L01/diagnosis/no_lever_here | error | 开关在河边的第一格…… | 开关在河边的第二格…… |
| G0-U4-L04/walk-into-water/hint-1 | hint | 小狐狸在第一格就掉进了水坑。 | 小狐狸在第二格就掉进了水坑。 |
| G0-U4-L05/door-without-key/hint-1 | hint | 钥匙还在第一格。 | 钥匙还在第二格。 |
| G0-U4-L05/key-then-door/task | task | 金钥匙在第一格…… | 金钥匙在第二格…… |
| G0-U4-L05/key-then-door/hint-1 | hint | 钥匙在第一格，门在第四格。 | 钥匙在第二格，门在第四格。 |

## 环境与命令

沿用 OPS-019 / OPS-059 已验证的 Edge TTS 环境：

- Node 20.17.0（生成脚本）
- Python 3.11.8：`D:/soft/python3/python.exe`
- edge-tts 7.3.1；ffmpeg/ffprobe 6.1.1
- 代理：`http://127.0.0.1:12450`
- 音色、语速、音调保持原值不变：
  - task / hint：`zh-CN-XiaoxiaoNeural`，`-4%`，`-2Hz`
  - error：`zh-CN-XiaoxiaoNeural`，`-6%`，`-3Hz`

```powershell
$env:OPS059_PYTHON="D:/soft/python3/python.exe"
$env:OPS059_PROXY="http://127.0.0.1:12450"
cd apps/web
D:/soft/nvm/v20.17.0/node.exe scripts/ops-059-generate-audio.mjs `
  --keys=../../docs/roadmap/OPS-077-evidence/audio-keys.txt `
  --force --concurrency=2 --retries=2
```

## 真实生成结果

`apps/web/public/audio/coach/generation-report.json`：

- `generated: 7`
- `skipped: 0`
- `failed: 0`
- `missing: 0`
- `selectedOccurrences: 7`
- `keysFile: ../../docs/roadmap/OPS-077-evidence/audio-keys.txt`
- `force: true`、`concurrency: 2`、`retries: 2`

生成后 manifest：

- `uniqueClips: 1408`、`availableClips: 1408`、`missingClips: 0`
- `productionApproved: false`、`usage: internal-acceptance-only`
- `summary.totalBytes`：51,367,392 → 51,368,400（+1,008）
- `summary.totalDurationSeconds`：8,561.27 → 8,561.43（+0.16）

脚本在生成后还会对全部 1,408 个唯一片段逐条执行 ffprobe 完整性校验，因此本次运行约 13 分钟；其中 TTS 生成只有这 7 段。

## 新旧音频对照

文本变化会改变内容哈希，因此目标文件名随之更新；旧的 7 个文件已确认不再被 manifest 引用后删除（原文件已备份到 `%TEMP%\ops077-old-audio`）。除这 7 个文件外，其余 1,401 个 MP3 未发生变化。

| audioKey | 旧文件 | 新文件 | 旧 bytes / 秒 | 新 bytes / 秒 |
| --- | --- | --- | --- | --- |
| G0-U4-L01/pull-and-cross/task | `2a0f7c41bc86b2510c5a0203.mp3` | `d0fbe6fb2120ce33fb0d9030.mp3` | 46368 / 7.73 | 46512 / 7.75 |
| G0-U4-L01/pull-and-cross/hint-1 | `35e61d6350e747a558309742.mp3` | `fde5b2fcf7cbb8a78aff4412.mp3` | 21168 / 3.53 | 21456 / 3.58 |
| G0-U4-L01/diagnosis/no_lever_here | `371a0ef1c72a30ae58e766c2.mp3` | `ba509b6b411793151b3e9f2a.mp3` | 38016 / 6.34 | 38016 / 6.34 |
| G0-U4-L04/walk-into-water/hint-1 | `05fa61c0ed708bc52c85d9c8.mp3` | `32ada871ec2f680065d359e2.mp3` | 20736 / 3.46 | 20880 / 3.48 |
| G0-U4-L05/door-without-key/hint-1 | `1d67b7ba2aec602004487e8a.mp3` | `41b006074adefd1986821e58.mp3` | 25056 / 4.18 | 25344 / 4.22 |
| G0-U4-L05/key-then-door/task | `e1a225b032fa0f427f3683c1.mp3` | `02d029d89ec45603e43553af.mp3` | 56592 / 9.43 | 56736 / 9.46 |
| G0-U4-L05/key-then-door/hint-1 | `a66d582cef22d6e72ee89989.mp3` | `6b5d702cb2764c5065e13bb6.mp3` | 19440 / 3.24 | 19440 / 3.24 |

两个条目字节数、时长恰好不变，是因为“第一格”与“第二格”字数相同且 Edge 编码帧长一致；ASR 已确认音频内容确实不同。

## 朗读内容核验

使用现有 `faster-whisper 1.2.0` + Whisper `small`（CPU int8，`language=zh`，`vad_filter=False`）对新录音和旧备份逐段转写，原始结果见 `asr-whisper-small.json`。ASR 仅作独立抽查，manifest 中的精确文本才是产品实际朗读内容；中文同音字会造成个别转写偏差（如“钥匙/要是”“金钥匙/今天要是”），但新旧“第一格 / 第二格”均清晰可辨。

| 片段 | 新录音 ASR | 旧录音 ASR |
| --- | --- | --- |
| L01 task | 开关就在第二格…… | 開關就在第1格…… |
| L01 hint-1 | 走到第2格以后…… | 走到第1格以后…… |
| L01 diagnosis | 开关在河边的第二格…… | 开关在河边的第一格…… |
| L04 hint-1 | 小狐狸在第二格，就掉进了水坑。 | 小狐狸在第1格，就掉进了水坑。 |
| L05 door hint-1 | 小狐狸在門前停住了，要是還在第二格。 | 小狐狸在門前停住了，要是還在第1格。 |
| L05 key hint-1 | 鑰匙在第2格，门在第4格。 | 钥匙在第1格，门在第4格。 |
| L05 key task | 今天要是在第二格…… | 今要是在第一格…… |

## 同步与差异

- `manifest.json`：仅 7 个目标条目的 `text/hash/file` 及其中 5 个的 `bytes/durationSeconds` 变化；`lessons` 数组与其余 1,727 个条目完全未变。条目顺序保留原文件顺序，避免无意义重排。
- `coach-audio-index.json`：仅这 7 个条目的 `text/file` 变化，条目数与顺序不变，`generatedAt` 随生成更新。
- `generation-report.json`：如实记录本次只生成 7 段，不伪造成全量生成。
- 删除的 7 个旧 MP3 均已确认是各自 audioKey 独占的旧哈希文件；删除后 `v1/` 下恰为 1,408 个 MP3，与 manifest 唯一哈希数一致，无孤儿文件。
- 未修改生成脚本、播放器、课程代码、UI 或 V2 视觉。

## 测试

```powershell
cd apps/web
D:/soft/nvm/v22.22.3/node.exe node_modules/vitest/vitest.mjs run `
  src/features/lessons/voice/coach-audio.test.ts --reporter=verbose
```

结果：`Test Files 1 passed (1)`，`Tests 9 passed (9)`。覆盖计划/manifest/index 对齐、每条录音可用且在磁盘、无孤儿 MP3、去重、播放查找以及 `productionApproved=false`。

未运行全量构建/E2E：本次只改静态配音数据；#636 集成后按该 PR 的门禁统一验证。

## 交付边界

- 未新建功能 PR，未合并、未部署。
- 未修改其他课程功能、播放器代码或 V2 视觉。
- `productionApproved` 保持 `false`。
- 本分支作为 handoff 交给主 Muse 集成到 #636。
