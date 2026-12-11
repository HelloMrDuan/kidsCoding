/**
 * OPS-085: V3 golden classroom for every G1 story lesson.
 *
 * L01 keeps its static route (`/learn/story-lab/G1-U1-L01/golden`) and L02 has
 * its own approved slots; both are served by the same StoryGoldenClassroom
 * entry. Unknown ids 404 instead of mounting an empty workbench.
 */
import { notFound } from 'next/navigation'

import { StoryGoldenClassroom } from '@/features/lessons/story/story-golden-classroom'
import { getStoryLesson } from '@/features/lessons/story/story-registry'
import { currentLessonDraftOwner } from '@/features/lessons/draft-identity'
import { LessonDraftBoundary } from '@/features/lessons/lesson-draft-boundary'

export default async function StoryGoldenClassroomPage({
  params,
}: {
  params: Promise<{ lessonId: string }>
}) {
  const { lessonId } = await params
  const known = lessonId === 'G1-U1-L01' || lessonId === 'G1-U1-L02' || Boolean(getStoryLesson(lessonId))
  if (!known) notFound()

  const owner = await currentLessonDraftOwner()
  return (
    <LessonDraftBoundary key={owner} owner={owner}>
      <StoryGoldenClassroom lessonId={lessonId} />
    </LessonDraftBoundary>
  )
}
