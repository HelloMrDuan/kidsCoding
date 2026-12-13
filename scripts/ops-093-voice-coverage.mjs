/**
 * OPS-093 fixed-teaching-text static-audio coverage list.
 *
 * Classifies every fixed G0/G1 teaching text this专项 touches into exactly
 * one bucket, so a missing recording is never silently relabelled as
 * "dynamic TTS":
 * - reuse:    an existing static clip matches the complete text + speaker.
 * - missing:  fixed text with NO static clip (option A: no new audio is
 *             created here; listed for a future authorized recording batch,
 *             productionApproved stays false).
 * - dynamic:  genuinely runtime-composed feedback (child program results,
 *             counts, names) that cannot be pre-recorded verbatim.
 * - downgrade: static clip exists but playback fails at runtime; the shared
 *             player falls back to browser TTS and reports the failure.
 *
 * Run: node scripts/ops-093-voice-coverage.mjs
 * Writes docs/roadmap/ops-093-voice-coverage.{json,md}.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const index = JSON.parse(
  readFileSync(join(root, 'apps/web/src/features/lessons/voice/coach-audio-index.json'), 'utf8'),
)
const bySpeakerText = new Map(index.entries.map((e) => [`${e.speaker}\u0000${e.text}`, e]))

/** Fixed G1-U1-L01/L02 teaching texts, extracted from the lesson data file. */
function storyFixedTexts() {
  const src = readFileSync(
    join(root, 'apps/web/src/content/curriculum/g1-u1-story-lessons.ts'),
    'utf8',
  )
  const lessons = [
    { id: 'G1-U1-L01', from: src.indexOf('G1_U1_L01_STORY_LESSON'), to: src.indexOf('G1_U1_L02_STORY_LESSON') },
    { id: 'G1-U1-L02', from: src.indexOf('G1_U1_L02_STORY_LESSON'), to: src.length },
  ]
  const hintArrays = {
    'G1-U1-L01': [...src.match(/const TIERED_HINTS[^=]*=\s*\[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]),
    'G1-U1-L02': [...src.match(/const L02_TIERED_HINTS[^=]*=\s*\[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]),
  }
  const out = []
  for (const lesson of lessons) {
    const body = src.slice(lesson.from, lesson.to)
    const steps = [...body.matchAll(/id: '([\w-]+)',\s*\n\s*kind: '([\w-]+)',\s*\n\s*title: '([^']+)',\s*\n\s*instruction: '([^']+)',\s*\n\s*predict: '([^']+)'/g)]
    for (const [, stepId, , , instruction, predict] of steps) {
      out.push({ lessonId: lesson.id, audioKey: `${lesson.id}/${stepId}/task`, category: 'task', speaker: 'xiaoxiao', text: instruction })
      out.push({ lessonId: lesson.id, audioKey: `${lesson.id}/${stepId}/predict`, category: 'question', speaker: 'xiaoyi', text: predict })
      hintArrays[lesson.id].forEach((text, i) =>
        out.push({ lessonId: lesson.id, audioKey: `${lesson.id}/${stepId}/hint-${i + 1}`, category: 'hint', speaker: 'xiaoxiao', text }),
      )
    }
    for (const [, prompt] of body.matchAll(/creative: \{ prompt: '([^']+)' \}/g)) {
      out.push({ lessonId: lesson.id, audioKey: `${lesson.id}/creative/creative-prompt`, category: 'creative', speaker: 'xiaoyi', text: prompt })
    }
    const reflection = body.match(/reflection: \{\s*\n\s*question: '([^']+)'/)
    if (reflection) {
      out.push({ lessonId: lesson.id, audioKey: `${lesson.id}/review/question`, category: 'question', speaker: 'xiaoyi', text: reflection[1] })
    }
  }
  return out
}

const fixed = storyFixedTexts()
const reuse = []
const missing = []
for (const item of fixed) {
  const hit = bySpeakerText.get(`${item.speaker}\u0000${item.text}`)
  if (hit) reuse.push({ ...item, file: hit.file, matchedAudioKey: hit.audioKey })
  else missing.push(item)
}

const indexReuse = index.entries
  .filter((e) => /^G[01]-/.test(e.audioKey))
  .map((e) => ({ audioKey: e.audioKey, speaker: e.speaker, category: e.category, file: e.file }))

const dynamic = [
  { pattern: '运行反馈三行（预想/实际/下一步，含孩子程序的实际结果与积木位置）', reason: '含运行时判定结果，无法逐字预录' },
  { pattern: '诊断文案与关卡/积木编号拼接（如「第 N 块积木需要调整」）', reason: '编号随孩子程序变化' },
  { pattern: '完成数/进度/作品名等运行时数值文案', reason: '数值随学习状态变化' },
]
const downgrade = [
  { reason: 'static-failed', behavior: '静态文件打不开且浏览器不能朗读：按钮保留并显示原因，不静默' },
  { reason: 'no-source', behavior: '无静态录音且设备无 TTS：按钮禁用并显示原因' },
  { reason: 'speech-error / speech-timeout', behavior: 'TTS 出错或超时：实际 cancel 会话，显示重试提示，不与下一段重叠' },
  { reason: 'static-playback-failed', behavior: '静态播放失败先降级浏览器 TTS 完整朗读，仍失败才报 static-failed' },
]

const report = {
  generatedBy: 'scripts/ops-093-voice-coverage.mjs',
  indexEntries: index.entries.length,
  reuseIndexG0G1: indexReuse,
  storyFixed: { reuse, missing },
  dynamic,
  downgrade,
  authorization: 'option A unchanged; no new static audio created; productionApproved=false',
}
writeFileSync(join(root, 'docs/roadmap/ops-093-voice-coverage.json'), JSON.stringify(report, null, 2) + '\n')

const md = `# OPS-093 固定教学文案静态录音覆盖清单

生成：\`node scripts/ops-093-voice-coverage.mjs\`（机器可读版同目录 JSON）。
音频选项 A 不变：本专项不新增静态录音，productionApproved=false；
缺失项如实列出，等待后续授权录音批次，不得归入动态 TTS 冒充已覆盖。

## 已有资源复用（reuse）
- 录音索引共 ${index.entries.length} 条，其中 G0/G1 ${indexReuse.length} 条
  （全文+角色匹配复用，逐条见 JSON \`reuseIndexG0G1\`）。
- G1-U1-L01/L02 固定文案命中已有录音 ${reuse.length} 条。

## 缺失录音（missing，固定文案、无静态录音）
G1-U1-L01/L02 共 ${missing.length} 条（任务/预测/三级提示/创意/复盘问题），
当前经共享播放器浏览器 TTS 朗读并如实报告失败；逐条 audioKey/角色/原文见
JSON \`storyFixed.missing\`。录音批次授权后按 audioKey 补录即可接线不变。

## 真正动态反馈（dynamic）
${dynamic.map((d) => `- ${d.pattern}：${d.reason}。`).join('\n')}

## 播放失败降级（downgrade）
${downgrade.map((d) => `- \`${d.reason}\`：${d.behavior}。`).join('\n')}
`
writeFileSync(join(root, 'docs/roadmap/ops-093-voice-coverage.md'), md)
console.log(`index=${index.entries.length} g0g1=${indexReuse.length} storyFixed=${fixed.length} reuse=${reuse.length} missing=${missing.length}`)
