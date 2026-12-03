'use client'

import { check, listsOf, runG3Project, saysOf, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l06-science-board.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 200,
    runs: step >= 2 ? 2 : 1,
    seed: 20261201,
    drive: ({ frame }) => {
      const local = frame % 200
      const keys: Record<string, boolean> = {}
      if (local >= 10 && local < 13) keys['1'] = true
      if (local >= 70 && local < 73) keys['2'] = true
      if (local >= 130 && local < 133) keys['3'] = true
      return { keys }
    },
  })
  const section = String(trace.finalVars['当前展区'] ?? '')
  const visits = listsOf(trace, '已参观')
  const adds = visits.filter((event) => event.op === 'add').map((event) => String(event.item))
  const order = adds.slice(0, 3)
  const named = section === '骰子' && order.join(',') === '太阳,雨滴,骰子'
  const facts = saysOf(trace).map((event) => event.text)
  const factCount = ['太阳给地球带来光和热', '雨滴从云里落下形成雨', '骰子每一面出现的概率相近']
    .filter((text) => facts.includes(text)).length
  const done = facts.filter((text) => text === '三个展区都参观完了').length
  const perRun = Array.from({ length: trace.runs }, (_, run) => visits.filter((event) => event.run === run && event.op === 'add').length)
  const cleared = perRun.every((count) => count === 3)
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('panel', 'task', '骰子展板报对名字', named,
      `最后展区“${section || '空'}”，参观顺序：${adds.join(' → ') || '没有记录'}`),
    check('guide', 'stage', '讲解员跟着展区说话', facts.length >= 2,
      `讲解 ${facts.length} 次${facts.length ? `，最后一句“${facts.at(-1)}”` : ''}`),
  ]
  if (step >= 1) {
    checks.push(check('facts', 'knowledge', '三块展板各说知识', factCount === 3,
      `三句知识说到 ${factCount} 句`))
  }
  if (step >= 2) {
    checks.push(check('finish', 'knowledge', '集齐三块并重置', cleared && done >= 1,
      `每轮加入 ${perRun.join('/')} 项，完成提示 ${done} 次`))
  }
  return toCourseJudgment(
    checks,
    `最后展区“${section}”，参观 ${adds.join(' → ')}，讲解 ${facts.length} 次。`,
    '三块展板名字、知识和集章都正确，展厅可以自己讲解了。',
    '互动展板还没讲对：先修骰子展板的名字，再补知识和集章。',
  )
}

export function ScienceBoardCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
