// 《我的舞蹈秀》桌面样板入口（OPS-038 第三阶段：学习模式层）。
// 课程尚未发布：样板页不在课程地图中链接，仅供桌面样板验证。
import type { Metadata } from 'next'
import { currentLessonDraftOwner } from '@/features/lessons/draft-identity'
import { LessonDraftBoundary } from '@/features/lessons/lesson-draft-boundary'
import DanceShowPage from '@/features/lessons/dance-show/ui/dance-show-page'
import { DanceShowNotOpen, danceShowPreviewEnabled } from '@/features/lessons/dance-show/dance-show-gate'

export const metadata: Metadata = {
  title: '我的舞蹈秀 · Scratch GUI 桌面样板',
  robots: { index: false },
}

export default async function Page() {
  if (!danceShowPreviewEnabled()) return <DanceShowNotOpen />
  const owner = await currentLessonDraftOwner()
  return (
    <LessonDraftBoundary key={owner} owner={owner}>
      <DanceShowPage />
    </LessonDraftBoundary>
  )
}
