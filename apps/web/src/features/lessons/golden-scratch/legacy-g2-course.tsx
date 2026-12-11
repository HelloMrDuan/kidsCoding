'use client'

import { g2ScratchLessons } from '@/content/curriculum/g2-u1-scratch-lessons'
import { catCostumesCourse } from './cat-costumes-course'
import type { LegacyG2Course } from './legacy-g2-activities'
import { legacyG2Courses } from './legacy-g2-courses'
import { legacyG2NextLesson, type LegacyG2GoldenId } from './legacy-g2-routes'
import { ScratchCourseEditor, type ScratchGoldenCourse } from './scratch-course-editor'

const courses: Record<LegacyG2GoldenId, LegacyG2Course> = {
  'G2-U1-L02': catCostumesCourse,
  ...legacyG2Courses,
}

export function LegacyG2CourseEditor({ lessonId, owner, host }: {
  lessonId: LegacyG2GoldenId
  owner: string
  host?: string
}) {
  const { id, title, story, sample } = g2ScratchLessons[lessonId]
  const { activities, badge, judge } = courses[lessonId]
  const course: ScratchGoldenCourse = {
    id,
    title,
    story,
    sample,
    activities,
    badge,
    completionTitle: `${title}完成`,
    nextLessonId: legacyG2NextLesson[lessonId],
    legacyLabHref: `/learn/scratch-lab/${id}`,
  }
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
