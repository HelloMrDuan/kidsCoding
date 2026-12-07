import { notFound } from 'next/navigation'

import { CourseDetailPage } from '@/features/curriculum/course-detail/course-detail-page'
import { getCourseDetailView } from '@/features/curriculum/course-detail/course-detail-data'

import { LegacyCatalogLesson } from './legacy-catalog-lesson'

/**
 * OPS-083 sample gate: while the new shared course-detail template is under
 * review, only the approved sample and the three cross-stage preview lessons
 * (G1/G2/G3 first lesson of U1) use it. The rest of the catalog keeps the
 * existing page until the user confirms the visuals and interactions and the
 * rollout task is authorised.
 */
const COURSE_DETAIL_SAMPLES = new Set(['G0-U1-L01', 'G1-U1-L01', 'G2-U1-L01', 'G3-U1-L01'])

export default async function CatalogLessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params

  if (COURSE_DETAIL_SAMPLES.has(lessonId)) {
    const detail = getCourseDetailView(lessonId)
    if (!detail) notFound()
    return <CourseDetailPage detail={detail} />
  }

  return <LegacyCatalogLesson lessonId={lessonId} />
}
