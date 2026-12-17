import { resolveCourseAccess } from '@/features/billing/resolve-course-access'
import type { LaunchLessonDefinition } from '@/features/domain/types'
import type { GuestProgress } from '@/features/progress/local-progress'

import { unifiedCompletedIds } from './course-completion'

/**
 * Single recommendation rule for the learning map: the hero CTA, the
 * default unit and the current node all derive from this function.
 * Real completed IDs only — no launch/formal-course alias recognition
 * (SYS-101). Precedence:
 *  1. recorded current lesson, if incomplete and playable (continue
 *     where the child left off, including skip-ahead records);
 *  2. first incomplete playable lesson;
 *  3. first incomplete lesson (locked destination shows lock screen);
 *  4. recorded current lesson (all complete: re-study entry);
 *  5. last lesson.
 */
export function recommendLaunchLesson(
  lessons: LaunchLessonDefinition[],
  progress: GuestProgress,
  hasLaunchPack: boolean,
): LaunchLessonDefinition | null {
  const completedIds = new Set(unifiedCompletedIds(progress))
  const playable = (lesson: LaunchLessonDefinition) =>
    resolveCourseAccess({ lessonPhase: lesson.phase, hasLaunchPack }) === 'allowed'
  const current = lessons.find((lesson) => lesson.id === progress.currentLessonId)
  return (
    (current && !completedIds.has(current.id) && playable(current) ? current : undefined) ??
    lessons.find((lesson) => !completedIds.has(lesson.id) && playable(lesson)) ??
    lessons.find((lesson) => !completedIds.has(lesson.id)) ??
    current ??
    lessons.at(-1) ??
    null
  )
}
