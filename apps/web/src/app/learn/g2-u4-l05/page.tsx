// G2-U4-L05《试玩记录与修复》课堂入口（真实 Scratch GUI）。
import type { Metadata } from 'next'

import { currentCreateOwner } from '@/features/create/create-owner'
import { ScratchCoursePage } from '@/features/lessons/g2-u4/shared/scratch-course-page'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '试玩记录与修复 · G2-U4-L05',
  robots: { index: false },
}

export default async function Page() {
  const owner = await currentCreateOwner()
  if (!owner) {
    return (
      <main className="kc-page-main">
        <p role="alert">无法确认账号，请重新登录后再打开这一课。</p>
      </main>
    )
  }
  return <ScratchCoursePage key={owner} lessonId="G2-U4-L05" owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
