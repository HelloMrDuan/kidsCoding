'use client'

import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import type { PracticeExercise } from './practice-model'
import { selectPracticeRunner } from './practice-runner-select'
import { EventPracticeRunner } from './event-practice-runner'
import { G2GoldenPracticeRunner } from './g2-golden-practice-runner'
import { G3PracticeRunner } from './g3-practice-runner'
import { GridPracticeRunner } from './grid-practice-runner'
import { SharedStoryPracticeRunner } from './g1-story-practice-runner'
import { StoryV3PracticeRunner } from './practice-v3-workspace'
import { StoryPracticeRunner } from './story-practice-runner'
import { ScratchPracticeRunner } from './scratch-practice-runner'
import { U4PracticeRunner } from './u4-practice-runner'
import { WorkspacePracticeRunner } from './workspace-practice-runner'

const noop = () => {}

/**
 * 练习中心与单元项目页共用的运行器挂载（OPS-088）。选择只由 selectPracticeRunner 决定；
 * `project` 为真时一律传 mode="project"，否则不传 mode，各运行器保持自身默认。
 */
export function PracticeExerciseRunner({
  exercise,
  owner,
  host,
  project = false,
  onSaved = noop,
  classroomHref,
}: {
  exercise: PracticeExercise
  owner: string | null
  host?: string
  project?: boolean
  onSaved?: () => void
  /** OPS-084：内层“回课堂”与练习 chrome 共用服务端解析的同一入口；仅 ScratchPracticeRunner 用。 */
  classroomHref?: string
}) {
  // R4: unknown identity locks every engine at this single mount point
  // (practice hub + unit project), including scratch/workspace runners
  // whose inner editors keep their own storage.
  if (!isKnownOwner(owner)) {
    return (
      <p role="alert" className="rounded-2xl bg-white p-5 text-sm text-slate-600">
        当前账号无法确认，练习已锁定。请刷新页面后重试。
      </p>
    )
  }
  const mode = project ? ('project' as const) : undefined
  const choice = selectPracticeRunner(exercise, project)
  switch (choice.runner) {
    case 'StoryPracticeRunner':
      return <StoryPracticeRunner exercise={choice.exercise} owner={owner} onSaved={onSaved} />
    case 'SharedStoryPracticeRunner':
      return <SharedStoryPracticeRunner exercise={choice.exercise} owner={owner} onSaved={onSaved} mode={mode} />
    case 'StoryV3PracticeRunner':
      return <StoryV3PracticeRunner exercise={choice.exercise} owner={owner} onSaved={onSaved} mode={mode} />
    case 'EventPracticeRunner':
      return <EventPracticeRunner exercise={choice.exercise} owner={owner} onSaved={onSaved} mode={mode} />
    case 'GridPracticeRunner':
      return <GridPracticeRunner exercise={choice.exercise} owner={owner} onSaved={onSaved} mode={mode} />
    case 'G3PracticeRunner':
      return <G3PracticeRunner exercise={choice.exercise} owner={owner} host={host} onSaved={onSaved} mode={mode} />
    case 'G2GoldenPracticeRunner':
      return <G2GoldenPracticeRunner exercise={choice.exercise} owner={owner} host={host} onSaved={onSaved} mode={mode} />
    case 'ScratchPracticeRunner':
      return <ScratchPracticeRunner exercise={choice.exercise} owner={owner} onSaved={onSaved} mode={mode} classroomHref={classroomHref} />
    case 'WorkspacePracticeRunner':
      return <WorkspacePracticeRunner exercise={choice.exercise} owner={owner} onSaved={onSaved} mode={mode} />
    case 'U4PracticeRunner':
      return <U4PracticeRunner exercise={choice.exercise} owner={owner} host={host} onSaved={onSaved} mode={mode} />
    default:
      return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600">这类练习暂时只在单元的正式课堂中使用。</p>
  }
}
