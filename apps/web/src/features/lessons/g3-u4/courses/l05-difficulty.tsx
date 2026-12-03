'use client'

import { check, costumesOf, motionOf, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment } from '../../golden-scratch/scratch-course-editor'
import { course } from './l05-difficulty.course'


export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 1400, runs: 2, seed: 20261201 })
  const runs = Array.from({ length: trace.runs }, (_, run) => run)
  // 同一帧里先“按分数算速度”再“夹到上限”，取该帧最后写入的值才是实际生效速度。
  const speedsOf = (run: number) => {
    const byFrame = new Map<number, number>()
    for (const event of varsOf(trace, '速度', run)) byFrame.set(event.frame, Number(event.value))
    return [...byFrame.values()]
  }
  const growsOk = runs.every((run) => {
    const speeds = speedsOf(run)
    const max = speeds.length ? Math.max(...speeds) : 0
    const monotonic = speeds.every((value, index) => index === 0 || value >= speeds[index - 1])
    return max >= 6 && new Set(speeds).size >= 3 && monotonic
  })
  const moveOk = runs.every((run) => motionOf(trace, '陨石', run).length >= 10)
  const hotOk = runs.every((run) => costumesOf(trace, '陨石', run).some((event) => event.costume === '炽热陨石'))
  const capOk = runs.every((run) => speedsOf(run).every((value) => value <= 12))
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧 × ${trace.runs} 轮，没有报错`),
    check('fall', 'task', '陨石一直往下落', moveOk,
      `陨石位移事件 ${runs.map((run) => motionOf(trace, '陨石', run).length).join(' / ')} 次`),
    check('speed', 'task', '速度会随分数变快', growsOk,
      `最大速度 ${runs.map((run) => Math.max(...speedsOf(run), 0)).join(' / ')}（需要 6 以上）`),
  ]
  if (step >= 1) {
    checks.push(check('costume', 'knowledge', '速度变快时换成炽热样子', hotOk,
      `两轮陨石造型：${runs.map((run) => [...new Set(costumesOf(trace, '陨石', run).map((event) => event.costume))].join('、') || '未切换').join(' / ')}`))
  }
  if (step >= 2) {
    const maxima = runs.map((run) => Math.max(...speedsOf(run), 0))
    checks.push(check('cap', 'task', '速度不超过上限 12', capOk,
      `两轮最大速度 ${maxima.join(' / ')}（上限 12）`))
  }
  // 检查提示按关卡区分：只提当前关及之前关的任务，不提前要求后续关内容。
  let failLine = '难度曲线还没做出来：先让速度跟着分数变快。'
  if (step >= 1) failLine = '难度曲线还没做出来：先让速度跟着分数变快，再补表现。'
  if (step >= 2) failLine = '难度曲线还没做出来：先让速度跟着分数变快，再补表现和上限。'
  return toCourseJudgment(
    checks,
    `两轮最大速度 ${runs.map((run) => Math.max(...speedsOf(run), 0)).join(' / ')}，陨石位移 ${runs.map((run) => motionOf(trace, '陨石', run).length).join(' / ')} 次。`,
    '速度随分数变快，陨石换上了炽热造型，速度也没有超过上限。',
    failLine,
  )
}

export function DifficultyCurveCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
