'use client'

import { check, runG3Project, saysOf, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l04-ball-bounce.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 420, seed: 20261201 })
  const samples = trace.samples.map((sample) => sample.targets['小球']).filter(Boolean)
  let xFlips = 0
  let yFlips = 0
  for (let index = 1; index < samples.length; index += 1) {
    const dx1 = samples[index - 1].x - (samples[index - 2]?.x ?? samples[index - 1].x)
    const dx2 = samples[index].x - samples[index - 1].x
    const dy1 = samples[index - 1].y - (samples[index - 2]?.y ?? samples[index - 1].y)
    const dy2 = samples[index].y - samples[index - 1].y
    if (dx1 !== 0 && dx2 !== 0 && Math.sign(dx1) !== Math.sign(dx2)) xFlips += 1
    if (dy1 !== 0 && dy2 !== 0 && Math.sign(dy1) !== Math.sign(dy2)) yFlips += 1
  }
  const stayed = samples.every((target) => Math.abs(target.x) <= 215 && Math.abs(target.y) <= 145)
  const bounces = Number(trace.finalVars['反弹次数'] ?? 0)
  const speedX = Math.abs(Number(trace.finalVars['速度x'] ?? 0))
  const speedY = Math.abs(Number(trace.finalVars['速度y'] ?? 0))
  const speeched = saysOf(trace).filter((event) => event.text.startsWith('反弹 ')).length
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('bounds', 'task', '小球来回弹跳', xFlips >= 2 && yFlips >= 2 && stayed && bounces >= 4,
      `左右反向 ${xFlips} 次、上下反向 ${yFlips} 次、反弹 ${bounces} 次${stayed ? '' : '，有一次跑出实验箱'}`),
    check('box', 'stage', '小球留在实验箱里', stayed,
      stayed ? '每一帧都在实验箱范围内' : `最后位置 x=${samples.at(-1)?.x.toFixed(0)}、y=${samples.at(-1)?.y.toFixed(0)}`),
  ]
  if (step >= 1) {
    checks.push(check('speed', 'knowledge', '反弹后速度变快', speedX >= 5 || speedY >= 3.5,
      `结束时速度x=${speedX.toFixed(2)}、速度y=${speedY.toFixed(2)}（需要任一超过初速度 25% 以上）`))
  }
  if (step >= 2) {
    checks.push(check('say', 'knowledge', '播报反弹次数', speeched >= 2,
      `“反弹 N”出现 ${speeched} 次`))
  }
  return toCourseJudgment(
    checks,
    `左右反向 ${xFlips} 次、上下反向 ${yFlips} 次，反弹 ${bounces} 次，速度x=${speedX.toFixed(2)}。`,
    '小球在实验箱里来回弹跳，速度随反弹变化，还能播报次数。',
    '小球还没有弹起来：先修下边界方向，再改反弹加速和播报。',
  )
}

export function BallBounceCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
