// G2-U3-L03《随机出现的礼物》课堂入口。
// 课程尚未发布：教学参数仍是提议值，目录仍为 outline_not_playable，不在课程地图中链接。
import type { Metadata } from 'next'
import { currentLessonDraftOwner } from '@/features/lessons/draft-identity'
import { LessonDraftBoundary } from '@/features/lessons/lesson-draft-boundary'
import { LessonPage } from '@/features/lessons/g2-u3-l03/ui/lesson-page'

export const metadata: Metadata = {
  title: '随机出现的礼物 · G2-U3-L03',
  robots: { index: false },
}

export default async function Page() {
  const owner = await currentLessonDraftOwner()
  return (
    <LessonDraftBoundary key={owner} owner={owner}>
      <LessonPage />
    </LessonDraftBoundary>
  )
}
