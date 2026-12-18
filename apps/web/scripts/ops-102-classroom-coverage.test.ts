import { describe, expect, it } from 'vitest'

import { A0_U1_L01_COUNTER_EXAMPLE, a0u1L01 } from '@/content/curriculum/a0-u1-ai-lessons'
import { g2ScratchLessons } from '@/content/curriculum/g2-u1-scratch-lessons'
import { catCostumesCourse } from '@/features/lessons/golden-scratch/cat-costumes-course'
import { legacyG2Courses } from '@/features/lessons/golden-scratch/legacy-g2-courses'
import { parkFriendsCourse } from '@/features/lessons/golden-scratch/park-friends-course'
import index from '@/features/lessons/voice/coach-audio-index.json'
import { PYTHON_TRIAL_EXPECTED_OUTPUT } from '@/features/python-lab/python-lab-grade'
import { pythonHintLayers, type PythonErrorKind } from '@/features/python-lab/python-error-hints'
import { pythonPracticeLessons } from '@/features/python-lab/python-multi-grade'
import { course as c0 } from '@/features/lessons/g3-u2/courses/l01-level-entry.course'
import { course as c1 } from '@/features/lessons/g3-u2/courses/l02-multi-backdrop.course'
import { course as c2 } from '@/features/lessons/g3-u2/courses/l03-collect-unlock.course'
import { course as c3 } from '@/features/lessons/g3-u2/courses/l04-moving-platform.course'
import { course as c4 } from '@/features/lessons/g3-u2/courses/l05-retry-challenge.course'
import { course as c5 } from '@/features/lessons/g3-u2/courses/l06-fantasy-castle.course'
import { course as c6 } from '@/features/lessons/g3-u3/courses/l01-day-night.course'
import { course as c7 } from '@/features/lessons/g3-u3/courses/l02-rain-drops.course'
import { course as c8 } from '@/features/lessons/g3-u3/courses/l03-dice-probability.course'
import { course as c9 } from '@/features/lessons/g3-u3/courses/l04-ball-bounce.course'
import { course as c10 } from '@/features/lessons/g3-u3/courses/l05-food-chain.course'
import { course as c11 } from '@/features/lessons/g3-u3/courses/l06-science-board.course'
import { course as c12 } from '@/features/lessons/g3-u4/courses/l01-idea-spin.course'
import { course as c13 } from '@/features/lessons/g3-u4/courses/l02-world-stage.course'
import { course as c14 } from '@/features/lessons/g3-u4/courses/l03-playtest.course'
import { course as c15 } from '@/features/lessons/g3-u4/courses/l04-feedback.course'
import { course as c16 } from '@/features/lessons/g3-u4/courses/l05-difficulty.course'
import { course as c17 } from '@/features/lessons/g3-u4/courses/l06-launch.course'
import { course as c18 } from '@/features/lessons/g3/courses/l01-star-flags.course'
import { course as c19 } from '@/features/lessons/g3/courses/l03-backpack.course'
import { course as c20 } from '@/features/lessons/g3/courses/l04-states.course'
import { course as c21 } from '@/features/lessons/g3/courses/l05-enemies.course'
import { course as c22 } from '@/features/lessons/g3/courses/l06-defense.course'
import { course as c23 } from '@/features/lessons/golden-scratch/forest-concert-course.course'
import { course as c24 } from '@/features/lessons/golden-scratch/meteor-course.course'

// OPS-102 close-out: coverage derived from the real classroom data (course
// story/activities/hints/completion, Python prompts/hints/shared error
// layers, A0 task/counter-example), NOT from the frozen manifest proving
// itself. Every read-aloud button the 44 lessons render must resolve to a
// runtime-index entry whose normalized text and speaker match the classroom
// copy, and the derived set must be exactly the 667 recorded references.
function speakable(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '')
    .replace(/（第\s*\d\s*层）/g, '')
    .replaceAll('→', '，然后')
    .replace(/\s+/g, ' ')
    .trim()
}

type Derived = { audioKey: string; speaker: string; text: string }

function deriveFromClassroomData(): Derived[] {
  const out: Derived[] = []
  const scratch = [c0,c1,c2,c3,c4,c5,c6,c7,c8,c9,c10,c11,c12,c13,c14,c15,c16,c17,c18,c19,c20,c21,c22,c23,c24, parkFriendsCourse]
  // Legacy G2 lessons assemble story/completionTitle in legacy-g2-course.tsx
  // from g2ScratchLessons + `${title}完成`; mirror that assembly here.
  for (const [id, legacy] of Object.entries({ 'G2-U1-L02': catCostumesCourse, ...legacyG2Courses })) {
    const lesson = g2ScratchLessons[id]
    scratch.push({
      id, title: lesson.title, story: lesson.story, sample: lesson.sample,
      activities: legacy.activities, badge: legacy.badge,
      completionTitle: `${lesson.title}完成`,
    } as (typeof scratch)[number])
  }
  for (const course of scratch) {
    out.push({ audioKey: `${course.id}/opening`, speaker: 'xiaoxiao', text: course.story })
    course.activities.forEach((activity, stepIndex) => {
      out.push({
        audioKey: `${course.id}/activity-${stepIndex + 1}/task`,
        speaker: 'xiaoxiao', text: activity.goal,
      })
      activity.hints.forEach((line, hintIndex) => {
        out.push({
          audioKey: `${course.id}/activity-${stepIndex + 1}/hint-${hintIndex + 1}`,
          speaker: 'xiaoxiao', text: line,
        })
      })
    })
    out.push({ audioKey: `${course.id}/completion`, speaker: 'xiaoyi', text: course.completionTitle })
  }
  // Python: trial lesson copy is inline in python-trial-lab.tsx.
  out.push({
    audioKey: 'P0-U1-L01/task', speaker: 'xiaoxiao',
    text: `任务：让 Python 程序只打印一行：${PYTHON_TRIAL_EXPECTED_OUTPUT}。自己修改代码，再点击运行。`,
  })
  out.push({ audioKey: 'P0-U1-L01/hint-1', speaker: 'xiaoxiao', text: '提示：Python 用 print 向屏幕输出内容。' })
  // Scope is the 44 OPS-102 lessons: P0 only. P3 lessons in the same table
  // also render read-aloud buttons but have no recordings yet (TTS fallback);
  // recorded as a follow-up observation, not silently widened into OPS-102.
  for (const [lessonId, lesson] of Object.entries(pythonPracticeLessons).filter(([id]) => id.startsWith('P0-'))) {
    out.push({ audioKey: `${lessonId}/task`, speaker: 'xiaoxiao', text: lesson.prompt })
    out.push({ audioKey: `${lessonId}/hint-1`, speaker: 'xiaoxiao', text: lesson.hint })
  }
  const kinds: PythonErrorKind[] = [
    'syntax', 'indentation', 'name', 'type', 'value',
    'timeout', 'wrong-output', 'engine', 'unknown',
  ]
  for (const kind of kinds) {
    // Reach each kind through the real classifier inputs where possible;
    // layers text itself is the classroom copy either way.
    const { layers } = pythonHintLayers(
      kind === 'syntax' ? 'SyntaxError' : kind === 'indentation' ? 'IndentationError'
      : kind === 'name' ? 'NameError' : kind === 'type' ? 'TypeError'
      : kind === 'value' ? 'ValueError' : kind === 'timeout' ? 'timeout'
      : kind === 'engine' ? 'NetworkError' : null,
      kind === 'wrong-output',
    )
    layers.forEach((line, i) => {
      out.push({ audioKey: `python-shared/error-hint-${kind}-${i + 1}`, speaker: 'xiaoxiao', text: line })
    })
  }
  out.push({
    audioKey: 'A0-U1-L01/task', speaker: 'xiaoxiao',
    text: `${a0u1L01.story}分类规则：${a0u1L01.rule}。`,
  })
  out.push({
    audioKey: 'A0-U1-L01/counterexample', speaker: 'xiaoxiao',
    text: `反例辨析：会发声就是 AI 吗？${A0_U1_L01_COUNTER_EXAMPLE.name}，请分类并写出理由。`,
  })
  return out
}

describe('OPS-102 classroom-data audio coverage', () => {
  const derived = deriveFromClassroomData()
  const byKey = new Map(index.entries.map((e) => [e.audioKey, e]))

  it('derives exactly 667 references across 44 lessons + python-shared', () => {
    expect(derived).toHaveLength(667)
    expect(new Set(derived.map((d) => d.audioKey)).size).toBe(667)
    const lessons = new Set(derived.map((d) => d.audioKey.split('/')[0]))
    expect(lessons.size).toBe(45) // 44 lessons + python-shared
    expect(lessons.has('G2-U2-L02')).toBe(true)
  })

  it('every classroom read-aloud resolves to a matching static recording', () => {
    const problems: string[] = []
    for (const d of derived) {
      const entry = byKey.get(d.audioKey)
      if (!entry) { problems.push(`${d.audioKey}: not in runtime index`); continue }
      if (entry.speaker !== d.speaker) problems.push(`${d.audioKey}: speaker ${entry.speaker} != ${d.speaker}`)
      if (entry.text !== speakable(d.text)) problems.push(`${d.audioKey}: index text != classroom copy`)
      if (!entry.file.endsWith('.mp3')) problems.push(`${d.audioKey}: not a static mp3`)
    }
    expect(problems).toEqual([])
  })
})
