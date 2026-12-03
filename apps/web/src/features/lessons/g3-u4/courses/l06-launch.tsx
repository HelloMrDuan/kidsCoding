'use client'

import { broadcastsOf, check, clonesOf, runG3Project, saysOf, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment } from '../../golden-scratch/scratch-course-editor'
import { course } from './l06-launch.course'


function perRun(trace: Awaited<ReturnType<typeof runG3Project>>, run: number) {
  const name = String(varsOf(trace, '游戏名', run).at(-1)?.value ?? '')
  const said = saysOf(trace).filter((event) => event.run === run).map((event) => event.text)
  const broadcasts = broadcastsOf(trace).filter((event) => event.run === run)
  const clones = clonesOf(trace, 'create', run)
  return { name, said, broadcasts, clones }
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 200, runs: 2, seed: 20261201 })
  const runs = Array.from({ length: trace.runs }, (_, run) => run).map((run) => perRun(trace, run))
  const nameOk = runs.every((run) => run.name.trim().length >= 2 && run.name !== '未命名')
  const introOk = runs.every((run) => run.said.some((text) => text === `我的游戏：${run.name}`))
  const detailsOk = runs.every((run) => run.said.includes('类型：收集类') && run.said.includes('目标：收集星星'))
  const finaleOk = runs.every((run) => run.broadcasts.length >= 1
    && run.clones.length === 3
    && run.said.includes('谢谢大家！'))
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧 × ${trace.runs} 轮，没有报错`),
    check('name', 'task', '给游戏起好了名字', nameOk, `游戏名：${runs[0]?.name || '空'}`),
    check('intro', 'stage', '开场白说出游戏名', introOk, runs[0]?.said.find((text) => text.startsWith('我的游戏：')) ?? '没有开场白'),
  ]
  if (step >= 1) {
    checks.push(check('details', 'knowledge', '类型和目标都介绍了', detailsOk,
      `介绍句：${runs[0]?.said.filter((text) => text.startsWith('类型：') || text.startsWith('目标：')).join(' / ') || '没有'}`))
  }
  if (step >= 2) {
    checks.push(check('finale', 'task', '谢幕广播和彩带都到位', finaleOk,
      `广播 ${runs[0]?.broadcasts.length ?? 0} 次，彩带克隆 ${runs[0]?.clones.length ?? 0} 条，结束语：${runs[0]?.said.at(-1) ?? '无'}`))
  }
  // 检查提示按关卡区分：只提当前关及之前关的任务，不提前要求后续关内容。
  let failLine = '发布会还没准备好：先给游戏起名。'
  if (step >= 1) failLine = '发布会还没准备好：先给游戏起名，再补类型和目标。'
  if (step >= 2) failLine = '发布会还没准备好：先给游戏起名，再补类型、目标和谢幕。'
  return toCourseJudgment(
    checks,
    `游戏名“${runs[0]?.name ?? ''}”，广播 ${runs.map((run) => run.broadcasts.length).join(' / ')} 次，彩带 ${runs.map((run) => run.clones.length).join(' / ')} 条。`,
    '游戏名、类型和目标都介绍清楚了，谢幕广播也放出了彩带。',
    failLine,
  )
}

export function LaunchEventCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
