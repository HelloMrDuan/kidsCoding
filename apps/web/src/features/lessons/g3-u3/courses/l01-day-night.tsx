'use client'

import { check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l01-day-night.course'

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
