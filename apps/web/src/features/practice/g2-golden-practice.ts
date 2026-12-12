/**
 * G2 已迁移 golden 课堂的练习注册表。
 *
 * 与 G3 的 `g3-practice.ts` 相同：练习不复制课堂数据，只登记每一节已迁移
 * 的 `ScratchCourseEditor` 课程；练习运行器据此构建一次性练习目标，并复用
 * 课堂的真实 .sb3 示例与真实 VM 判定。
 *
 * - G2-U1-L03 有独立的 golden 课程与练习判定；
 * - OPS-088 迁移的其余课节（见 g2-golden-lessons.ts）打开与 `LegacyG2CourseEditor`
 *   相同的课堂示例，判定走 g2-golden-legacy-practice.ts 的真实 VM 会话；
 * - 尚未迁移的 G2 课节（G2-U2-L02，等 OPS-090）继续走旧的 scratch-g2 实验台。
 */
import { g2ScratchLessons } from '@/content/curriculum/g2-u1-scratch-lessons'
import { course as forestConcertCourse } from '@/features/lessons/golden-scratch/forest-concert-course.course'
import type { CourseJudgment, ScratchGoldenCourse } from '@/features/lessons/golden-scratch/scratch-course-editor'

import { isG2LegacyGoldenPracticeLesson } from './g2-golden-lessons'
import { judgeForestConcertPracticeBytes } from './g2-golden-practice-checks'
import type { PracticeKind } from './practice-model'

export type G2GoldenEntry = { course: ScratchGoldenCourse }

export const G2_GOLDEN_COURSES: Record<string, G2GoldenEntry> = {
  'G2-U1-L03': { course: forestConcertCourse },
}

/**
 * Golden workbench entry for a G2 practice source lesson. G2-U1-L03 keeps its own
 * golden course; the other migrated lessons open the same classroom sample as
 * `LegacyG2CourseEditor` (`g2ScratchLessons[lessonId].sample`). The practice
 * runner replaces id, title, story and activities, so only the sample and the
 * course chrome come from here.
 */
export function g2GoldenEntryFor(lessonId: string): G2GoldenEntry | null {
  const own = G2_GOLDEN_COURSES[lessonId]
  if (own) return own
  if (!isG2LegacyGoldenPracticeLesson(lessonId)) return null
  const lesson = g2ScratchLessons[lessonId]
  if (!lesson) return null
  return {
    course: {
      id: lesson.id,
      title: lesson.title,
      story: lesson.story,
      sample: lesson.sample,
      completionTitle: `${lesson.title}完成`,
      badge: '练习完成',
      activities: [],
    },
  }
}

/** Real VM judge per migrated golden lesson, selected by practice kind. */
export const G2_GOLDEN_PRACTICE_JUDGES: Record<string, (
  kind: PracticeKind, bytes: ArrayBuffer, observed: boolean,
) => Promise<CourseJudgment>> = {
  'G2-U1-L03': judgeForestConcertPracticeBytes,
}

/** Separate .sb3 draft key for a practice, never the classroom lesson id. */
export function g2GoldenArchiveKeyFor(exerciseId: string, sourceLessonId?: string): string {
  const safe = exerciseId.replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+/g, '-')
  if (/^G2-U\d-L\d{2}-(?:basic|advanced|creative|project)$/.test(safe)) return safe
  const lesson = sourceLessonId?.match(/^G2-U\d-L\d{2}$/)?.[0]
  return lesson ? `${lesson}-${exerciseId.endsWith('/project') ? 'project' : 'creative'}` : safe
}
