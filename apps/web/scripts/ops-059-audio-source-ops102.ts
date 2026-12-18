// OPS-102: 44 lessons (Scratch Golden/G3, Python P0, Classify A0) had no coach
// recordings because their classroom families never wired ReadAloudButton.
// The frozen occurrence list lives in ops-102-audio-manifest.json (lessonId,
// audioKey, normalized text, speaker/voice/prosody, hash, file); generation is
// ops-102-generate-audio.py. All 667 references are recorded (667 new clips,
// zero reuse of the previous 3203 entries), so they join the default plan.
import type { PlanBuilder } from './ops-059-audio-source-core'
import frozen from './ops-102-audio-manifest.json'

export function enumerateOps102CoachAudio() {
  return frozen.entries.map((entry) => ({
    audioKey: entry.audioKey,
    lessonId: entry.lessonId,
    lessonTitle: entry.lessonTitle,
    category: entry.category as 'opening' | 'task' | 'hint' | 'error' | 'completion',
    speaker: entry.speaker as 'xiaoxiao' | 'xiaoyi',
    text: entry.text,
    family: 'ops-102',
  }))
}

export function appendOps102Lessons(builder: PlanBuilder) {
  const seen = new Set(builder.lessons.map((lesson) => lesson.lessonId))
  for (const entry of frozen.entries) {
    if (!seen.has(entry.lessonId)) {
      seen.add(entry.lessonId)
      builder.lessons.push({ lessonId: entry.lessonId, title: entry.lessonTitle, steps: 0, counts: {} })
    }
  }
}
