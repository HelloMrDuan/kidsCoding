import { PythonTrialLab } from '@/features/python-lab/python-trial-lab'
import { PythonMultiLab } from '@/features/python-lab/python-multi-lab'
import { isMultiPythonLessonId } from '@/features/python-lab/python-multi-grade'
import { PYTHON_TRIAL_LESSON_ID } from '@/features/python-lab/python-lab-grade'
import { notFound } from 'next/navigation'
import { CourseNotOpen, isCourseReleased } from '@/features/curriculum/course-release-gate'
import { P0U2L01Classroom } from '@/features/python-lab/p0-u2-l01-classroom'
import { PythonUnitClassroom } from '@/features/python-lab/python-unit-classroom'
import { getPythonUnitLesson, isPythonUnitProject } from '@/features/python-lab/p0-u2-unit-catalog'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  const title = lessonId === 'P0-U2-L01' ? '判断今天穿什么' : getPythonUnitLesson(lessonId)?.title
  return title ? { title: `${title} · KidsCoding`, icons: { icon: '/python-lab/p0-u2-l01/teacher.png' } } : {}
}

export default async function PythonLabPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  if (lessonId === 'P0-U2-L01') {
    return isCourseReleased(lessonId) ? <P0U2L01Classroom /> : <CourseNotOpen lessonId={lessonId} />
  }
  const unitLesson = getPythonUnitLesson(lessonId)
  if (unitLesson && !isPythonUnitProject(lessonId)) {
    return isCourseReleased(lessonId) ? <PythonUnitClassroom lesson={unitLesson} /> : <CourseNotOpen lessonId={lessonId} />
  }
  if (lessonId === PYTHON_TRIAL_LESSON_ID) return <PythonTrialLab />
  if (isMultiPythonLessonId(lessonId)) return <PythonMultiLab lessonId={lessonId} />
  notFound()
}
