import { notFound } from 'next/navigation'

import { CourseDetailPage } from '@/features/curriculum/course-detail/course-detail-page'
import { getCourseDetailView, UNIFIED_DETAIL_LESSON_IDS } from '@/features/curriculum/course-detail/course-detail-data'

import { LegacyCatalogLesson } from './legacy-catalog-lesson'
import { CourseNotOpen, isCourseReleased } from '@/features/curriculum/course-release-gate'

/**
 * OPS-083 rollout: all 96 core lessons (G0–G3) share the approved V2
 * course-detail template. The other catalog tracks keep the existing page
 * until their stage gets the same review; unknown lessons still 404.
 */
export default async function CatalogLessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  if (!isCourseReleased(lessonId)) return <CourseNotOpen lessonId={lessonId} />

  if (UNIFIED_DETAIL_LESSON_IDS.has(lessonId)) {
    const detail = getCourseDetailView(lessonId)
    if (!detail) notFound()
    return <CourseDetailPage detail={detail} />
  }

  return <LegacyCatalogLesson lessonId={lessonId} />
}
