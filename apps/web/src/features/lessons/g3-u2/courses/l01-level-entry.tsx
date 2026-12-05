'use client'

import { broadcastsOf, check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l01-level-entry.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 160,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if ((frame >= 5 && frame < 10) || (frame >= 30 && frame < 35)) keys.space = true
      if (frame >= 50) keys['right arrow'] = true
      return { keys }
    },
  })
  const backdrops = trace.events.filter((event) => event.type === 'backdrop').map((event) => event.name)
  const depart = broadcastsOf(trace, '出发')
  const win = broadcastsOf(trace, '胜利')
  const state = Number(trace.finalVars['游戏状态'])
  const entrance = backdrops.includes('塔楼') && depart.length >= 1
  const guard = depart.length === 1
  const victory = state === 2 && backdrops.includes('胜利庭院') && win.length >= 1
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('entrance', 'task', '空格启动入口', entrance,
      entrance ? `背景经过：${backdrops.join(' → ')}；出发广播 ${depart.length} 次` : `背景经过：${backdrops.join(' → ') || '无'}；没有切到塔楼或没有广播出发`),
    check('state', 'knowledge', '状态变成进行中', state >= 1,
      state >= 1 ? `游戏状态 = ${state}` : '按下空格后游戏状态仍是 0'),
  ]
  if (step >= 1) {
    checks.push(check('guard', 'knowledge', '连按空格只触发一次', guard,
      guard ? '两次按键只产生 1 次出发广播' : `出发广播出现 ${depart.length} 次，入口被重复触发`))
  }
  if (step >= 2) {
    checks.push(check('victory', 'task', '走到尽头触发胜利', victory,
      victory ? '游戏状态为 2，背景切到胜利庭院，并广播胜利' : `结束时状态 ${state}，背景 ${backdrops.at(-1) ?? '未知'}，胜利广播 ${win.length} 次`))
    checks.push(check('victoryState', 'knowledge', '胜利用状态 2 表示', state === 2,
      `游戏状态 = ${state}；通关后应为 2`))
  }
  const varTrail = varsOf(trace, '游戏状态').map((event) => `${event.frame}帧:${String(event.value)}`).join(' → ')
  return toCourseJudgment(
    checks,
    `游戏状态变化：${varTrail || '没有变化'}；背景经过 ${backdrops.length} 次切换。`,
    '入口状态、背景和广播连成了一条线，重复按键和通关也都照顾到了。',
    '入口还没有打通：先让空格同时切换背景并广播出发，再处理重复按键和胜利。',
  )
}

export function LevelEntryCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
