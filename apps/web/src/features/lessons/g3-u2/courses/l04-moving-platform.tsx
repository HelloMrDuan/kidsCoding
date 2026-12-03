'use client'

import { check, runG3Project, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l04-moving-platform.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 200,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if (frame >= 40 && frame < 46) keys.space = true
      return { keys }
    },
  })
  const platformSamples = trace.samples.map((sample) => sample.targets['平台']).filter(Boolean)
  const xs = platformSamples.map((target) => target.x)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const patrolling = xs.length > 20 && maxX - minX >= 100 && maxX <= 140 && minX >= -140
  const bothWays = maxX >= 100 && minX <= -100
  const pairs = trace.samples.filter((sample) => sample.frame >= 20 && sample.frame <= 190 &&
    sample.targets['勇者'] && sample.targets['平台'])
  // 起跳的几帧里勇者故意离开平台，水平跟随只在地面高度上考核。
  const settled = pairs.filter((sample) =>
    Math.abs(sample.targets['勇者'].y - (sample.targets['平台'].y + 25)) <= 12)
  const riding = settled.filter((sample) =>
    Math.abs(sample.targets['勇者'].x - sample.targets['平台'].x) <= 60)
  const rideRatio = settled.length > 0 ? riding.length / settled.length : 0
  const heroPeak = Math.max(...pairs.map((sample) => sample.targets['勇者'].y), -999)
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('patrol', 'task', '石台左右巡逻', patrolling,
      xs.length === 0 ? '没有采集到石台' : `石台 x 从 ${minX.toFixed(0)} 到 ${maxX.toFixed(0)}`),
    check('bounds', 'knowledge', '巡逻不冲出舞台', bothWays && maxX <= 140 && minX >= -160,
      bothWays ? '左右两边都到过，且留在舞台内' : `最左 ${minX.toFixed(0)}、最右 ${maxX.toFixed(0)}，需要两边都走到`),
  ]
  if (step >= 1) {
    checks.push(check('ride', 'knowledge', '勇者跟着平台走', rideRatio >= 0.85,
      `勇者与平台位置匹配的帧占 ${Math.round(rideRatio * 100)}%（需要 85% 以上）`))
    checks.push(check('floor', 'task', '勇者站在平台上方', rideRatio >= 0.85,
      `勇者最高到 y=${heroPeak.toFixed(0)}，平台 y=${platformSamples.at(-1)?.y ?? '未知'}`))
  }
  if (step >= 2) {
    checks.push(check('jump', 'task', '按空格能起跳', heroPeak >= 0,
      `勇者最高到 y=${heroPeak.toFixed(0)}（平台高度附近约 -35）`))
    const landed = pairs.at(-1)
    const landing = landed ? Math.abs(landed.targets['勇者'].y - (landed.targets['平台'].y + 25)) : 999
    checks.push(check('land', 'stage', '起跳后落回平台', landing <= 12,
      landed ? `结束时勇者 y=${landed.targets['勇者'].y.toFixed(0)}、平台 y=${landed.targets['平台'].y.toFixed(0)}` : '没有采集到结尾画面'))
  }
  return toCourseJudgment(
    checks,
    `石台在 x=${minX.toFixed(0)} 到 ${maxX.toFixed(0)} 之间移动，勇者与平台匹配率 ${Math.round(rideRatio * 100)}%，最高 y=${heroPeak.toFixed(0)}。`,
    '石台来回巡逻，勇者能站稳、跟走，也能跳起后落回平台。',
    '平台还没有巡逻：先检查右边界的速度方向，再看勇者的跟随与起跳。',
  )
}

export function MovingPlatformCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
