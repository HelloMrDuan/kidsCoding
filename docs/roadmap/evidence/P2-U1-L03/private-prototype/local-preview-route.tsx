// Local preview only, never publish or register in official catalog.
import { notFound } from 'next/navigation'
import { PythonUnitClassroom } from '@/features/python-lab/python-unit-classroom'
import { p2U1L03Lesson } from '@/features/python-lab/p2-u1-l03-lesson'
export const dynamic='force-dynamic'
export default async function Page({params}:{params:Promise<{lessonId:string}>}) {
  if(process.env.KC_LOCAL_P2_PREVIEW!=='1')notFound()
  if((await params).lessonId!==p2U1L03Lesson.id)notFound()
  return <PythonUnitClassroom lesson={p2U1L03Lesson}/>
}
