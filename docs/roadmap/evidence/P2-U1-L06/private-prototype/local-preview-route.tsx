// Local preview only, never publish or register in official catalog.
import { notFound } from 'next/navigation'
import { PythonUnitClassroom } from '@/features/python-lab/python-unit-classroom'
import { p2U1L03Lesson } from '@/features/python-lab/p2-u1-l03-lesson'
import { p2U1L04Lesson } from '@/features/python-lab/p2-u1-l04-lesson'
import { p2U1L05Lesson } from '@/features/python-lab/p2-u1-l05-lesson'
import { p2U1L06Lesson } from '@/features/python-lab/p2-u1-l06-lesson'
export const dynamic='force-dynamic'
export default async function Page({params}:{params:Promise<{lessonId:string}>}) {
  if(process.env.KC_LOCAL_P2_PREVIEW!=='1')notFound()
  const id=(await params).lessonId
  const lesson=[p2U1L03Lesson,p2U1L04Lesson,p2U1L05Lesson,p2U1L06Lesson].find(x=>x.id===id)
  if(!lesson)notFound()
  return <PythonUnitClassroom lesson={lesson}/>
}
