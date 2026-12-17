import { notFound } from 'next/navigation'

import { currentLessonDraftOwner } from '@/features/lessons/draft-identity'
import { practiceClassroomHref } from '@/features/practice/practice-classroom-href'
import { PracticeHub } from '@/features/practice/practice-hub'
import { getPracticeLevel } from '@/features/practice/practice-registry'
import { CourseNotOpen, isCourseReleased } from '@/features/curriculum/course-release-gate'

export const dynamic = 'force-dynamic'

/**
 * 课后练习入口：/learn/practice/<lessonId>。
 * 只服务已登记的真实课后练习；未登记课节 404，不用静态页或假运行顶替。
 * 进度、草稿与作品按服务端解析的 owner 隔离，与课程进度键完全分开。
 */
export default async function LessonPracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ lessonId: string }>
  searchParams: Promise<{ exercise?: string }>
}) {
  const { lessonId } = await params
  const { exercise } = await searchParams
  if (!isCourseReleased(lessonId)) return <CourseNotOpen lessonId={lessonId} />
  const level = getPracticeLevel(lessonId)
  if (!level) notFound()
  const owner = await currentLessonDraftOwner()
  return (
    <PracticeHub
      lessonId={level.lessonId}
      owner={owner}
      initialExercise={exercise}
      host={process.env.SCRATCH_CREATE_GUI_URL}
      classroomHref={practiceClassroomHref(level)}
    />
  )
}
