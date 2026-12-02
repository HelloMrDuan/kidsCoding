'use client'

import { check, runG3Project, saysOf, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U3-L04',
  title: '小球反弹物理',
  story: '小球在实验箱里来回弹跳。可它碰到下边界时速度仍然是 −2，于是一直往下钻，再也不回来。先修好下边界的速度方向，再让每次反弹后速度变快一点，最后播报反弹次数。',
  sample: '/scratch-samples/g3-u3-l04-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '小球反弹完成',
  badge: '物理实验员',
  nextLessonId: 'G3-U3-L05',
  activities: [
    {
      title: '让小球从下边界弹回',
      goal: '点绿旗，小球落到下边界后继续往下走，反弹次数不再增加。把下边界判断里的“将速度y设为 −2”改成 2，让小球向上弹回。',
      prediction: { question: '小球碰到下边界后，速度y 应该是什么方向？', choices: ['负数，继续往下', '正数，向上弹回'] },
      hints: [
        '看小球碰到下边界那一帧，y 坐标和速度y 的符号。',
        '速度y 为正数时 y 坐标增加，向上运动。',
        '把下边界的 −2 改成 2。',
      ],
    },
    {
      title: '每次反弹快一点',
      goal: '现在小球速度一直不变。把四个边界判断里的“速度 = 速度 × −1”改成“速度 = 速度 × −1.25”，让每次反弹后速度增加 25%。',
      hints: [
        '反弹既要换方向，又可以让速度变大。',
        '把乘以 −1 换成乘以 −1.25。',
        '四个边界（左右上下）都要改。',
      ],
    },
    {
      title: '播报反弹次数',
      goal: '每次反弹都让“反弹次数”加 1，并说出“反弹 次数”，方便观察能量变化。',
      hints: [
        '每碰到一个边界都要计数。',
        '计数后马上说，别放在循环外。',
        '用“连接”把“反弹 ”和次数拼起来。',
      ],
    },
  ],
}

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
