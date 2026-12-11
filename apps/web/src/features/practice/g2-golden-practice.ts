/**
 * G2 已迁移 golden 课堂的练习注册表。
 *
 * 与 G3 的 `g3-practice.ts` 相同：练习不复制课堂数据，只登记每一节已迁移
 * 的 `ScratchCourseEditor` 课程；练习运行器据此构建一次性练习目标，并复用
 * 课堂的真实 .sb3 示例与真实 VM 判定。尚未迁移到 golden 工作台的 G2 课节
 * 继续走旧的 scratch-g2 实验台。
 */
import { course as forestConcertCourse } from '@/features/lessons/golden-scratch/forest-concert-course.course'
import type { CourseJudgment, ScratchGoldenCourse } from '@/features/lessons/golden-scratch/scratch-course-editor'

import { judgeForestConcertPracticeBytes } from './g2-golden-practice-checks'
import type { PracticeKind } from './practice-model'

export type G2GoldenEntry = { course: ScratchGoldenCourse }

export const G2_GOLDEN_COURSES: Record<string, G2GoldenEntry> = {
  'G2-U1-L03': { course: forestConcertCourse },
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
