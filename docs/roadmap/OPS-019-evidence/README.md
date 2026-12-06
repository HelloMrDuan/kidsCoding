# OPS-019 × OPS-059 G0-U1 课程改名配音验收证据

日期：2026-12-05
仓库：`HelloMrDuan/kidsCoding`
目标 PR：#638（OPS-019，分支 `ops-019-g0-u1-formal-titles-minimal`）
集成基底：`194b4030`
本次 handoff 分支：`codex/ops-019-coach-audio`
工作树：`C:\Users\段治军\Documents\ChatGPT\kids\kids-ops019-audio`

## 范围

#638 将 G0-U1 五节课程改为正式名称，原有开场/完成语仍在朗读旧课名。本次只重新生成这五节课程的 opening 与 completion，共 10 段：

| 课程 | 旧课名 | 新课名 |
| --- | --- | --- |
| G0-U1-L01 | 按下开始，小狐狸出发 | 小狐狸认识按钮 |
| G0-U1-L03 | 数一数，刚好走三步 | 向右走三步 |
| G0-U1-L04 | 转个弯，绕开大石头 | 转弯避开石头 |
| G0-U1-L05 | 先拿钥匙再开门 | 先开门再前进 |
| G0-U1-L06 | 做一张森林寻路卡 | 制作森林寻路卡 |

G0-U1-L02 的正式名称未变，未列入本次范围。其余课程、其余音频、课程功能、播放逻辑均未修改。

精确范围清单：`audio-keys.txt`。

## 环境与命令

沿用此前 OPS-059 已验证的 Edge TTS 环境：

- Node 20.17.0（生成脚本；Node 22 会在本机 Blockly 媒体复制处失败）
- Python 3.11.8：`D:/soft/python3/python.exe`
- edge-tts 7.3.1；ffmpeg/ffprobe 6.1.1
- 代理：`http://127.0.0.1:12450`
- 开场：`zh-CN-XiaoxiaoNeural`，`+2%`，`+2Hz`
- 完成语：`zh-CN-XiaoyiNeural`，`+6%`，`+5Hz`

```bash
export OPS059_PYTHON="D:/soft/python3/python.exe"
export OPS059_PROXY="http://127.0.0.1:12450"
cd apps/web
D:/soft/nvm/v20.17.0/node.exe scripts/ops-059-generate-audio.mjs \
  --keys=../../docs/roadmap/OPS-019-evidence/audio-keys.txt \
  --force --concurrency=2 --retries=2
```

生成脚本新增了向后兼容的 `--keys=<file>` 精确选择器；原有 `--only` 只能按分类或整课选择，会多生成不需要的片段。

## 真实生成结果

`apps/web/public/audio/coach/generation-report.json`：

- `generated: 10`
- `skipped: 0`
- `failed: 0`
- `missing: 0`
- `selectedOccurrences: 10`
- `keysFile: ../../docs/roadmap/OPS-019-evidence/audio-keys.txt`
- `force: true`、`concurrency: 2`、`retries: 2`

生成后 manifest：

- `availableClips: 1408`
- `missingClips: 0`
- `productionApproved: false`
- `usage: internal-acceptance-only`

## 10 段音频前后对比

| audioKey | 文件 | 旧 bytes / 秒 | 新 bytes / 秒 |
| --- | --- | --- | --- |
| G0-U1-L01/opening | `b17f05695bcc958ef56c610e.mp3` | 90720 / 15.12 | 86400 / 14.40 |
| G0-U1-L01/completion | `db3870598c859473b436a5a9.mp3` | 29232 / 4.87 | 25200 / 4.20 |
| G0-U1-L03/opening | `2956138dccce05123be434a6.mp3` | 94032 / 15.67 | 88992 / 14.83 |
| G0-U1-L03/completion | `9d94672751361780e6c5282c.mp3` | 27936 / 4.66 | 22320 / 3.72 |
| G0-U1-L04/opening | `0d65ecb6f1beedb69fa8373e.mp3` | 95328 / 15.89 | 91728 / 15.29 |
| G0-U1-L04/completion | `eec82076387a09fa44d4d8b5.mp3` | 27792 / 4.63 | 24480 / 4.08 |
| G0-U1-L05/opening | `1297be367e344ca12381ab63.mp3` | 111168 / 18.53 | 110448 / 18.41 |
| G0-U1-L05/completion | `064e2c4df15a1376caa94b2e.mp3` | 25488 / 4.25 | 25920 / 4.32 |
| G0-U1-L06/opening | `356d9997ea51109418002a97.mp3` | 94608 / 15.77 | 94032 / 15.67 |
| G0-U1-L06/completion | `ad19983c65ce162cdb75d1e8.mp3` | 26640 / 4.44 | 25344 / 4.22 |

文件名不变（内容哈希只取文本、说话人、音色、语速、音高和生成器版本；本次只改文本，PR 已先更新目标文件哈希），仅替换了这 10 个 MP3 的二进制内容。`git diff --numstat` 显示其余 1,398 个 MP3 无变化。

## 朗读内容核验

使用 `faster-whisper 1.2.0` + Whisper `small`（CPU int8，`language=zh`）对**新录音和旧备份**逐段转写，完整原始结果见 `asr-whisper-small.json`。ASR 仅作为独立抽查，不能替代 manifest 的精确文本；中文同音字会导致转写偏差（如“再/在”“寻/巡”），但新旧课名差异均已体现。

| 片段 | 新课名 | 新录音 ASR 摘要 | 旧录音 ASR 摘要 |
| --- | --- | --- | --- |
| L01 opening | 小狐狸认识按钮 | 欢迎来到小狐狸认识按钮… | 欢迎来到按下开始，小狐狸出发… |
| L01 completion | 小狐狸认识按钮 | 小狐狸認識按鈕…全部真的跑通了 | 按下开始，小狐狸出发…全部真的跑通了 |
| L03 opening | 向右走三步 | 欢迎来到向右走三步… | 歡迎來到屬一屬，剛好走三步… |
| L03 completion | 向右走三步 | 向右走三步…全部真的跑通了 | 數一數，剛好走三步…全部真的跑通了 |
| L04 opening | 转弯避开石头 | 欢迎来到 转弯避开石头… | 欢迎来到 转个弯 绕开大石头… |
| L04 completion | 转弯避开石头 | 轉彎避開石頭…全部真的跑通了 | 转个弯，绕开大石头…全部真的跑通了 |
| L05 opening | 先开门再前进 | 欢迎来到先开门在前进… | 欢迎来到先拿钥匙在开门… |
| L05 completion | 先开门再前进 | 先开门再前进…全部真的跑通了 | 先拿钥匙再开门…全部真的跑通了 |
| L06 opening | 制作森林寻路卡 | 欢迎来到制作森林巡路卡… | 歡迎來到做一張森林巡路卡… |
| L06 completion | 制作森林寻路卡 | 製作森林…全部真的跑通了（“寻路卡”被转写为同音近音“循璐恰”） | 做一張森林循璐卡…全部真的跑通了 |

费时说明：Whisper 的 VAD 依赖 `onnxruntime`，在本机加载时触发 access violation；本次关闭 VAD（`vad_filter=False`）后完成全部 20 段转写，不影响音频本身的生成与校验。

## 同步与差异说明

- `manifest.json`：10 个目标条目的 `bytes`/`durationSeconds` 按真实 MP3 更新；同一批课程其余 169 个条目的 `lessonTitle` 从旧课名同步为新课名（PR 原先只改了 `lessons` 摘要，未同步条目内 `lessonTitle`），无音频变化。
- `coach-audio-index.json`：运行时索引只含 `audioKey/speaker/category/text/file`；PR 已将其更新到新课名，本次重新生成后内容一致，仅 `generatedAt` 变化。
- `generation-report.json`：本次只记录这 10 段的真实生成，不伪造成全量生成。
- manifest 条目顺序与 `lessons` 顺序保留原文件顺序，避免无意义的全文件重排 diff；排序脚本仅做顺序恢复，不改变任何条目值。
- 汇总口径修正：旧 `summary.totalBytes/totalDurationSeconds` 按 1,734 个 occurrence 累加为 63,551,952 B / 10,592.17 s；新汇总按 1,408 个唯一 hash 去重累加为 51,367,392 B / 8,561.27 s。`uniqueClips/availableClips/missingClips` 未变，差异仅来自旧汇总把重复文本重复计费，不是音频文件变化。

## 测试

```bash
cd apps/web
D:/soft/nvm/v22.22.3/node.exe node_modules/vitest/vitest.mjs run \
  src/features/lessons/voice/coach-audio.test.ts --reporter=verbose
D:/soft/nvm/v22.22.3/node.exe node_modules/eslint/bin/eslint.js scripts/ops-059-generate-audio.mjs
```

结果：

- `Test Files 1 passed (1)`，`Tests 9 passed (9)`。覆盖 manifest/index/磁盘对齐、每条录音可用、无孤儿 MP3、去重、播放查找和 `productionApproved=false`。
- ESLint 对修改后的生成脚本 0 错误。
- 未运行全量构建/E2E：本次只改静态配音数据与生成脚本，播放逻辑和 UI 未变；主 Muse 将本成果集成到 #638 后按该 PR 的门禁统一验证。

## 交付边界

- 未新建重复功能 PR，未合并、未部署。
- 未修改其他课程功能、播放器代码或 V2 视觉。
- `productionApproved` 保持 `false`。
- 本分支作为 handoff 交给主 Muse 集成到 #638。
