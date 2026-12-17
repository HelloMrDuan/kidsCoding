import { notFound } from 'next/navigation'
import { currentCreateOwner } from '@/features/create/create-owner'
import { LegacyG2CourseEditor } from '@/features/lessons/golden-scratch/legacy-g2-course'
import { isLegacyG2GoldenId } from '@/features/lessons/golden-scratch/legacy-g2-routes'
import { CourseNotOpen, isCourseReleased } from '@/features/curriculum/course-release-gate'

export const dynamic = 'force-dynamic'

export default async function GoldenG2LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  if (!isLegacyG2GoldenId(lessonId)) notFound()
  if (!isCourseReleased(lessonId)) return <CourseNotOpen lessonId={lessonId} />
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后再打开 Scratch 课堂。</p></main>
  return <LegacyG2CourseEditor key={`${owner}/${lessonId}`} lessonId={lessonId} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
