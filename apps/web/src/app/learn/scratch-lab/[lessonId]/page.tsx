import { ScratchVMTrial } from '@/features/scratch-vm/scratch-vm-trial'
import { ScratchG2Lab } from '@/features/scratch-g2/scratch-g2-lab'
import { getG2ScratchLesson } from '@/content/curriculum/g2-u1-scratch-lessons'
import { notFound } from 'next/navigation'
import { CourseNotOpen, isCourseReleased } from '@/features/curriculum/course-release-gate'
export default async function ScratchVMTrialPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const {lessonId}=await params
  if(!isCourseReleased(lessonId))return <CourseNotOpen lessonId={lessonId}/>
  if(lessonId==='G3-U1-L02')return <ScratchVMTrial/>
  const g2=getG2ScratchLesson(lessonId)
  if(g2)return <ScratchG2Lab lesson={g2}/>
  notFound()
}
