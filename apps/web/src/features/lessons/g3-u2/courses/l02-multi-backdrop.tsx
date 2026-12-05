'use client'

import { broadcastsOf, check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l02-multi-backdrop.course'

const EXPECTED: Record<string, string> = { 出发: '塔楼', 失败: '地牢', 胜利: '胜利庭院' }

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 140,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if ((frame >= 5 && frame < 10) || (frame >= 40 && frame < 45)) keys['1'] = true
      if (frame >= 65 && frame < 70) keys['2'] = true
      if (frame >= 95 && frame < 100) keys['3'] = true
      return { keys }
    },
  })
  const mapping: Record<string, string[]> = {}
  let lastBroadcast: string | null = null
  for (const event of trace.events) {
    if (event.type === 'broadcast') lastBroadcast = event.name
    if (event.type === 'backdrop' && lastBroadcast) (mapping[lastBroadcast] ??= []).push(event.name)
  }
  const mappedNames = Object.keys(EXPECTED).filter((name) => {
    const seen = mapping[name] ?? []
    return seen.length > 0 && seen.every((backdrop) => backdrop === EXPECTED[name])
  })
  const mapped = mappedNames.length === 3
  const names = varsOf(trace, '背景名')
  const nameValue = String(trace.finalVars['背景名'] ?? '')
  const named = names.length >= 3 && nameValue === '胜利庭院'
  const depart = broadcastsOf(trace, '出发')
  const guarded = depart.length === 1
  const path = trace.events.filter((event) => event.type === 'backdrop').map((event) => event.name)
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('map', 'task', '三个广播切对背景', mapped,
      mapped ? '出发→塔楼、失败→地牢、胜利→胜利庭院' : `当前对照：${Object.entries(mapping).map(([name, value]) => `${name}→${value.join('/')}`).join('；') || '没有切换记录'}`),
    check('path', 'stage', '舞台背景按顺序变化', path.length >= 4,
      `背景经过：${path.join(' → ') || '无'}`),
  ]
  if (step >= 1) {
    checks.push(check('name', 'knowledge', '背景名跟着切换', named,
      named ? `背景名共写入 ${names.length} 次，最终为胜利庭院` : `背景名写入 ${names.length} 次，最终为“${nameValue || '空'}”`))
  }
  if (step >= 2) {
    checks.push(check('guard', 'knowledge', '同一关卡不重复广播', guarded,
      guarded ? '连按两次 1 只产生 1 次出发广播' : `出发广播出现 ${depart.length} 次，重复按键又触发了一次`))
  }
  return toCourseJudgment(
    checks,
    `背景经过 ${path.length} 次切换，最终背景“${path.at(-1) ?? '未知'}”，背景名“${nameValue || '空'}”。`,
    '广播、背景和背景名一一对应，重复按键也不会再切错场景。',
    '场景还没有对上：先核对三个接收脚本的背景，再补背景名和重复按键判断。',
  )
}

export function MultiBackdropCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
