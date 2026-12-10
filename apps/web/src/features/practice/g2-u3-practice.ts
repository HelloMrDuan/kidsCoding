/**
 * G2-U3-L01 课后练习（键盘单元，同一个真实 Scratch VM 实验台）。
 *
 * 复用课堂的按键脚本、真实 VM 的按键记录和小船 live x；练习目标改成
 * 课堂没有要求的组合路线：出去再回来、往返两段、自己改成非默认步数后
 * 仍能精确回到原点。判定实现见 g2-practice-checks.ts。
 */
import type { G2Lesson, G2Task } from '@/content/curriculum/g2-u1-scratch-lessons'
import { g2u3ScratchLessons } from '@/content/curriculum/g2-u3-scratch-lessons'

import { g2PracticePlatform } from './g2-golden-lessons'
import type { ScratchPracticeExercise, ScratchPracticeLevel } from './practice-model'

const U3 = 'G2-U3'

type PracticeSpec = {
  kind: ScratchPracticeExercise['kind']
  taskId: G2Task['id']
  title: string
  scenario: string
  goal: string
  minutes: [number, number]
  hints: [string, string, string]
  transfer: string
  openEnded?: boolean
}

function makeExercise(lesson: G2Lesson, spec: PracticeSpec): ScratchPracticeExercise {
  const task = lesson.tasks.find((item) => item.id === spec.taskId)
  if (!task) throw new Error(`${lesson.id} 缺少真实任务 ${spec.taskId}`)
  return {
    id: `${lesson.id}/${spec.kind}`,
    lessonId: lesson.id,
    unitId: U3,
    track: 'G2',
    kind: spec.kind,
    engine: 'scratch',
    title: spec.title,
    scenario: spec.scenario,
    goal: spec.goal,
    minutes: spec.minutes,
    hints: spec.hints,
    allowedBlocks: [],
    starterBlocks: [],
    transfer: spec.transfer,
    sourceLessonId: lesson.id,
    taskId: spec.taskId,
    ...g2PracticePlatform(lesson.id),
    requiredCapabilities: [task.skill],
    openEnded: spec.openEnded ?? spec.kind === 'creative',
  }
}

const L01: PracticeSpec[] = [
  {
    kind: 'basic',
    taskId: 'practiceA',
    title: '开出去再开回来一格',
    scenario: '巡逻回来要停在浮标旁：小船先向右开三格，再向左退一格。',
    goal: '先点绿旗回到 x 0，按 3 次右方向键（VM 记录 0→10→20→30），再按 1 次左方向键，让小船最后停在 x 20。',
    minutes: [5, 10],
    hints: [
      '先把左键脚本修好：它现在也是 +10，按左键反而往右。',
      '绿旗后依次按右键三次，观察区显示小船从 0 到 10、20、30。',
      '最后按一次左键，确认 VM 里小船停在 20，而不是继续往右。',
    ],
    transfer: '课堂 A 只要求连按三次右键到 30；练习要求再向左退一格，必须先修好左键脚本并理解两个方向的抵消。',
  },
  {
    kind: 'advanced',
    taskId: 'practiceB',
    title: '两段往返',
    scenario: '巡逻路线改成出去两段、再回来两段，最后要回到原点。',
    goal: '按至少 2 次右键、再按至少 2 次左键，让 VM 里小船最后回到 x 0，并且最后一次按键是左键。',
    minutes: [10, 15],
    hints: [
      '先确认右键 +10、左键 -10 两段脚本方向正确。',
      '右键出去两下到 x 20，再左键回来两下。',
      '看观察区的按键记录和 VM 的最终 x，最后一下必须是左键且停在 0。',
    ],
    transfer: '课堂 B 只做一次右键加一次左键；练习要求两段往返，检验孩子是否真的理解每一下按键的累加。',
  },
  {
    kind: 'creative',
    taskId: 'create',
    title: '我的非默认巡逻路线',
    scenario: '给巡逻小船换一套自己的步数，走一条出去又回来的路线。',
    goal: '把右键和左键的步数都改成不是 10 和 -10 的数字，至少按 4 次，最后让 VM 里小船回到 x 0。',
    minutes: [15, 30],
    hints: [
      '先选一组能互相抵消的步数，例如右键 15、左键 -15，或右键 20、左键 -5 多按几次。',
      '修改后应用积木，先点绿旗回到起点。',
      '按你的路线走完，观察区里至少出现一次非默认步数，最终 x 必须是 0。',
    ],
    transfer: '课堂创作只要求回到原点并有一次非默认步数；练习要求左右两侧都改成非默认步数并仍能精确回到原点。',
  },
]

export const G2_U3_PRACTICE: Record<string, ScratchPracticeLevel> = {
  'G2-U3-L01': {
    lessonId: 'G2-U3-L01',
    unitId: U3,
    track: 'G2',
    exercises: [
      makeExercise(g2u3ScratchLessons['G2-U3-L01'], L01[0]),
      makeExercise(g2u3ScratchLessons['G2-U3-L01'], L01[1]),
      makeExercise(g2u3ScratchLessons['G2-U3-L01'], L01[2]),
    ],
  },
}
