/**
 * OPS-084：课后练习「回课堂」的唯一路由来源。
 *
 * 练习不自己维护一份“哪些课迁移到了哪个课堂”的表。入口路由统一读
 * `getLessonMaturity`（SYS-101 唯一成熟度来源）：课节登记了 trialRoute 就用
 * 它（golden 课堂、Studio、实验台都来自同一登记），未登记才退回该引擎过去
 * 的正式课堂入口。这样 G1 故事课堂迁移到 golden 后，练习返回自动跟随，
 * 不会重新落回旧版 full chrome 页面，也不需要第二个 resolver。
 */
import { getLessonMaturity } from '@/features/curriculum/lesson-maturity'

import type { PracticeExercise, PracticeLevel } from './practice-model'

/**
 * The classroom page that existed before a lesson had a registered trial route.
 * Only used when the maturity registry has no trial route yet; migrated lessons
 * never reach this branch.
 */
export function fallbackClassroomHref(lessonId: string, exercise: PracticeExercise): string {
  if (exercise.engine === 'scratch' && exercise.platform === 'g3-golden') {
    return `/learn/scratch-lab/${exercise.sourceLessonId}/golden`
  }
  switch (exercise.engine) {
    case 'story':
      return `/learn/story-lab/${lessonId}`
    case 'event':
      return `/studio/blockly/event/${lessonId}`
    case 'scratch':
      return `/learn/scratch-lab/${lessonId}`
    case 'workspace':
    case 'u4':
      return `/learn/${lessonId.toLowerCase()}`
    default:
      return `/studio/blockly/grid/${lessonId}`
  }
}

/** Practice chrome 与练习内部返回链接共用的课堂目标。 */
export function practiceClassroomHref(level: PracticeLevel): string {
  const exercise = level.exercises[0]
  return getLessonMaturity(level.lessonId)?.trialRoute ?? fallbackClassroomHref(level.lessonId, exercise)
}
