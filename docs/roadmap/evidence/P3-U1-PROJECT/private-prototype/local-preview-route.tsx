// Local preview only, never publish or register in official catalog.
import { notFound } from 'next/navigation'
import { PythonUnitClassroom } from '@/features/python-lab/python-unit-classroom'
import { p2U1L01Lesson } from '@/features/python-lab/p2-u1-l01-lesson'
import { p2U1L02Lesson } from '@/features/python-lab/p2-u1-l02-lesson'
import { p2U1L03Lesson } from '@/features/python-lab/p2-u1-l03-lesson'
import { p2U1L04Lesson } from '@/features/python-lab/p2-u1-l04-lesson'
import { p2U1L05Lesson } from '@/features/python-lab/p2-u1-l05-lesson'
import { p2U1L06Lesson } from '@/features/python-lab/p2-u1-l06-lesson'
import { p2U1ProjectLesson } from '@/features/python-lab/p2-u1-project'
import { p2U2L01Lesson } from '@/features/python-lab/p2-u2-l01-lesson'
import { p2U2L02Lesson } from '@/features/python-lab/p2-u2-l02-lesson'
import { p2U2L03Lesson } from '@/features/python-lab/p2-u2-l03-lesson'
import { p2U2L04Lesson } from '@/features/python-lab/p2-u2-l04-lesson'
import { p2U2L05Lesson } from '@/features/python-lab/p2-u2-l05-lesson'
import { p2U2L06Lesson } from '@/features/python-lab/p2-u2-l06-lesson'
import { p2U2ProjectLesson } from '@/features/python-lab/p2-u2-project'
import { p2U3L01Lesson } from '@/features/python-lab/p2-u3-l01-lesson'
import { p2U3L02Lesson } from '@/features/python-lab/p2-u3-l02-lesson'
import { p2U3L03Lesson } from '@/features/python-lab/p2-u3-l03-lesson'
import { p2U3L04Lesson } from '@/features/python-lab/p2-u3-l04-lesson'
import { p2U3L05Lesson } from '@/features/python-lab/p2-u3-l05-lesson'
import { p2U3L06Lesson } from '@/features/python-lab/p2-u3-l06-lesson'
import { p2U3ProjectLesson } from '@/features/python-lab/p2-u3-project'
import { p2U4L01Lesson } from '@/features/python-lab/p2-u4-l01-lesson'
import { p2U4L02Lesson } from '@/features/python-lab/p2-u4-l02-lesson'
import { p2U4L03Lesson } from '@/features/python-lab/p2-u4-l03-lesson'
import { p2U4L04Lesson } from '@/features/python-lab/p2-u4-l04-lesson'
import { p2U4L05Lesson } from '@/features/python-lab/p2-u4-l05-lesson'
import { p2U4L06Lesson } from '@/features/python-lab/p2-u4-l06-lesson'
import { p2U4ProjectLesson } from '@/features/python-lab/p2-u4-project'
import { p3U1L06Lesson } from '@/features/python-lab/p3-u1-l06-lesson'
import { p3U1ProjectLesson } from '@/features/python-lab/p3-u1-project'
export const dynamic='force-dynamic'
export default async function Page({params}:{params:Promise<{lessonId:string}>}) {
  if(process.env.KC_LOCAL_P2_PREVIEW!=='1')notFound()
  const id=(await params).lessonId
  const lesson=[p2U1L01Lesson,p2U1L02Lesson,p2U1L03Lesson,p2U1L04Lesson,p2U1L05Lesson,p2U1L06Lesson,p2U1ProjectLesson,p2U2L01Lesson,p2U2L02Lesson,p2U2L03Lesson,p2U2L04Lesson,p2U2L05Lesson,p2U2L06Lesson,p2U2ProjectLesson,p2U3L01Lesson,p2U3L02Lesson,p2U3L03Lesson,p2U3L04Lesson,p2U3L05Lesson,p2U3L06Lesson,p2U3ProjectLesson,p2U4L01Lesson,p2U4L02Lesson,p2U4L03Lesson,p2U4L04Lesson,p2U4L05Lesson,p2U4L06Lesson,p2U4ProjectLesson,p3U1L06Lesson,p3U1ProjectLesson].find(x=>x.id===id)
  if(!lesson)notFound()
  return <PythonUnitClassroom lesson={lesson}/>
}
