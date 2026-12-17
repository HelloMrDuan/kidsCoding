// OPS-099: G1-U1-L01/L02 tiered hints were excluded from listStoryLessons()
// (original registry), so no static clips existed and hint playback fell back
// to browser TTS. Enumerate every step hint with the classroom audioKey.
import { G1_U1_L01_STORY_LESSON, G1_U1_L02_STORY_LESSON } from '@/content/curriculum/g1-u1-story-lessons'

import { createPlanBuilder } from './ops-059-audio-source-core'

export function enumerateOps099StoryHints() {
  const builder = createPlanBuilder()
  const { add } = builder
  builder.family = 'ops-099-story-hints'
  for (const lesson of [G1_U1_L01_STORY_LESSON, G1_U1_L02_STORY_LESSON]) {
    lesson.steps.forEach((step, index) => {
      step.hints.forEach((hint, hintIndex) => {
        add(lesson.id, lesson.title, 'hint', 'xiaoxiao', hint, `${step.id}/hint-${hintIndex + 1}`, step.id, index)
      })
    })
  }
  return builder.entries
}
