// G2-U4-L01《游戏规则说明书》课堂入口。
// 课程尚未发布：教学参数仍是提议值，目录仍为 outline_not_playable，不在课程地图中链接。
import type { Metadata } from 'next'
import { LessonPage } from '@/features/lessons/g2-u4-l01/ui/lesson-page'

export const metadata: Metadata = {
  title: '游戏规则说明书 · G2-U4-L01',
  robots: { index: false },
}

export default function Page() {
  return <LessonPage />
}
