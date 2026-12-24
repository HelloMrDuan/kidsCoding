import { notFound } from 'next/navigation'

import { CourseDetailPage } from '@/features/curriculum/course-detail/course-detail-page'
import { getCourseDetailView, UNIFIED_DETAIL_LESSON_IDS } from '@/features/curriculum/course-detail/course-detail-data'
import { CourseNotOpen, isCourseReleased } from '@/features/curriculum/course-release-gate'
import { P0_U2_L01_ID } from '@/features/python-lab/p0-u2-l01-lesson'

import { LegacyCatalogLesson } from './legacy-catalog-lesson'
import { P0U2L01Detail } from './p0-u2-l01-detail'
import { PythonUnitDetail } from './python-unit-detail'
import { getPythonUnitLesson, isPythonUnitProject } from '@/features/python-lab/p0-u2-unit-catalog'

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  const title = lessonId === P0_U2_L01_ID ? '判断今天穿什么' : getPythonUnitLesson(lessonId)?.title
  return title ? { title: `${title} · KidsCoding`, icons: { icon: '/python-lab/p0-u2-l01/teacher.png' } } : {}
}

/**
 * OPS-083 rollout: all 96 core lessons (G0–G3) share the approved V2
 * course-detail template. The other catalog tracks keep the existing page
 * until their stage gets the same review; unknown lessons still 404.
 */
export default async function CatalogLessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  const released = isCourseReleased(lessonId)
  if (lessonId === P0_U2_L01_ID) return <P0U2L01Detail showPythonPreview={released} />
  const pilot = getPythonUnitLesson(lessonId)
  if (pilot && !isPythonUnitProject(lessonId)) return <PythonUnitDetail lesson={pilot} preview={released} />
  if (!released) return <CourseNotOpen lessonId={lessonId} />

  if (UNIFIED_DETAIL_LESSON_IDS.has(lessonId)) {
    const detail = getCourseDetailView(lessonId)
    if (!detail) notFound()
    return <CourseDetailPage detail={detail} />
  }

  return <LegacyCatalogLesson lessonId={lessonId} />
}
