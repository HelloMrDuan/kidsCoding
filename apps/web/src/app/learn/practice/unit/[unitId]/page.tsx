import { notFound } from 'next/navigation'

import { currentLessonDraftOwner } from '@/features/lessons/draft-identity'
import { getUnitPracticeProject } from '@/features/practice/practice-registry'
import { UnitPracticeClient } from '@/features/practice/unit-practice-client'

export const dynamic = 'force-dynamic'

/**
 * 单元综合项目：/learn/practice/unit/<unitId>。
 * 只开放已登记、真实可运行的单元项目；未登记 404。
 */
export default async function UnitPracticePage({ params }: { params: Promise<{ unitId: string }> }) {
  const { unitId } = await params
  const project = getUnitPracticeProject(decodeURIComponent(unitId))
  if (!project) notFound()
  if (project.engine === 'grid' && !project.level) notFound()
  if (project.engine === 'event' && (!project.eventLevel || !project.goalSpec)) notFound()
  if (project.engine === 'scratch' && project.platform === 'g3-golden' && (!project.sourceLessonId || project.sourceStep === undefined)) notFound()
  if (project.engine === 'story' && !project.storyExercise) notFound()
  const owner = await currentLessonDraftOwner()
  return <UnitPracticeClient unitId={project.unitId} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
