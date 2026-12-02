'use client'

import { check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U3-L01',
  title: '模拟昼夜温度',
  story: '科学小队在观测站记录一天的温度。太阳本该在 18 点落山，可现在的程序里时间一到 24 就清零，太阳永远落不下去，温度也一直升高。先修好日落判断，再让太阳按时间移动，最后记录一天的最高温和最低温。',
  sample: '/scratch-samples/g3-u3-l01-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '昼夜温度模拟完成',
  badge: '气象观测员',
  nextLessonId: 'G3-U3-L02',
  activities: [
    {
      title: '让太阳按时落山',
      goal: '点绿旗，观察背景和时间变量。时间涨到 24 就归零，永远碰不到“大于 24”，所以太阳不会落山。把太阳脚本里的 24 改成 17.9，让 18 点左右切到夜晚，温度开始下降。',
      prediction: { question: '时间从 0 变到 24 后归零，用“大于 24”判断会怎样？', choices: ['永远不成立，太阳不落山', '每帧都成立，马上落山'] },
      hints: [
        '先看时间变量怎么变化，再找判断里的数字。',
        '时间到 24 会被设回 0，所以“大于 24”永远等不到。',
        '把判断里的 24 改成 17.9，让夜晚在 18 点前一点点开始。',
      ],
    },
    {
      title: '让太阳在天空移动',
      goal: '白天太阳应该从左边升到右边。给太阳加“将 x 坐标设为 时间 × 15 − 180”，让 0 点在左边、18 点接近右侧。',
      hints: [
        '时间从 0 到 24，x 坐标要跟着从 −180 走到 180。',
        '用“时间 × 15”把时间放大，再减去 180。',
        '把“将 x 坐标设为”放在重复执行里，每帧更新。',
      ],
    },
    {
      title: '记录最高温和最低温',
      goal: '温度已经会升会降，再把一天里的最高温和最低温记下来：温度比最高温大就更新最高温，比最低温小就更新最低温。',
      hints: [
        '每帧比较一次，比记录值更大或更小才更新。',
        '先比较最高温，再比较最低温。',
        '两个“如果”放在温度变化之后，每次变化都检查。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 480, seed: 20261201 })
  const backdrops = trace.events.filter((event) => event.type === 'backdrop').map((event) => event.name)
  const firstNight = backdrops.indexOf('夜晚')
  const cycle = firstNight > 0 && backdrops.lastIndexOf('白天') > firstNight
  const temps = varsOf(trace, '温度').map((event) => Number(event.value))
  const rose = temps.some((value, index) => index > 0 && value > temps[index - 1])
  const fell = temps.some((value, index) => index > 0 && value < temps[index - 1])
  const inRange = temps.length > 10 && temps.every((value) => value >= 4 && value <= 36)
  const sunSamples = trace.samples.map((sample) => sample.targets['太阳']).filter(Boolean)
  const sunXs = sunSamples.map((target) => target.x)
  const sunRange = sunXs.length > 0 ? Math.max(...sunXs) - Math.min(...sunXs) : 0
  const high = Number(trace.finalVars['最高温'] ?? 0)
  const low = Number(trace.finalVars['最低温'] ?? 0)
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('cycle', 'task', '太阳按时落山', cycle,
      cycle ? '背景在白天和夜晚之间往返' : `背景经过：${backdrops.join(' → ') || '没有切换'}`),
    check('temp', 'knowledge', '白天升温夜里降温', rose && fell && inRange,
      `温度记录 ${temps.length} 次，升高 ${rose ? '有' : '无'}、降低 ${fell ? '有' : '无'}，范围 ${temps.length ? `${Math.min(...temps)}~${Math.max(...temps)}` : '无'}`),
  ]
  if (step >= 1) {
    checks.push(check('sun', 'knowledge', '太阳跟着时间移动', sunRange >= 200,
      `太阳 x 坐标范围 ${sunRange.toFixed(0)}（需要 200 以上）`))
  }
  if (step >= 2) {
    checks.push(check('record', 'task', '记下最高温和最低温', high >= 27 && low <= 12,
      `最高温 ${high.toFixed(1)}、最低温 ${low.toFixed(1)}（需要 27 以上、12 以下）`))
  }
  return toCourseJudgment(
    checks,
    `背景经过 ${backdrops.length} 次切换，温度最终 ${temps.at(-1) ?? '未知'} 度，太阳最远走了 ${sunRange.toFixed(0)}。`,
    '日月按时间轮换，温度随昼夜升降，最高温和最低温也记下来了。',
    '昼夜温度还没有模拟出来：先修日落判断，再让太阳移动并记录温度范围。',
  )
}

export function DayNightCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
