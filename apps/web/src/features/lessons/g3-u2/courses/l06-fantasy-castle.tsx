'use client'

import { broadcastsOf, check, listsOf, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l06-fantasy-castle.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: step >= 2 ? 180 : 220,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if (frame >= 5 && frame < (step >= 2 ? 120 : 200)) keys['right arrow'] = true
      if (step >= 1 && frame >= 45 && frame < 200) keys['down arrow'] = true
      if (step >= 2 && frame >= 130 && frame < 136) keys.r = true
      return { keys }
    },
  })
  const run0 = listsOf(trace, '背包', 0)
  const adds = run0.filter((event) => event.op === 'add')
  const keys = trace.finalLists['背包']
  const collected = Array.isArray(keys) ? keys.length : 0
  const opens = broadcastsOf(trace, '开门')
  const thirdAdd = adds[2]?.frame
  const doorTiming = opens.length > 0 && thirdAdd !== undefined && opens[0].frame >= thirdAdd
  const hits = varsOf(trace, '生命').filter((event) => Number(event.by) < 0)
  const gaps = hits.slice(1).map((event, index) => event.frame - hits[index].frame)
  const spaced = hits.length >= 1 && gaps.every((gap) => gap >= 8)
  const state = Number(trace.finalVars['游戏状态'])
  const backdrops = trace.events.filter((event) => event.type === 'backdrop').map((event) => event.name)
  const win = broadcastsOf(trace, '胜利')
  const victory = state === 2 && backdrops.includes('胜利庭院') && win.length >= 1
  const life = Number(trace.finalVars['生命'])
  const reset = state === 0 && backdrops.at(-1) === '城堡大厅' && life === 3 && collected === 0
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('keys', 'task', '三把钥匙都被收集', collected === 3 || step >= 2,
      step >= 2 ? '重置后背包为空' : `结束时背包：${Array.isArray(keys) ? keys.join('、') : '空'}`),
  ]
  if (step >= 2) {
    checks.push(check('reset', 'task', '按 R 回到最初状态', reset,
      reset ? '游戏状态 0、城堡大厅、背包空、生命 3' : `状态 ${state}、背景 ${backdrops.at(-1) ?? '未知'}、背包 ${collected} 项、生命 ${life}`))
  } else {
    checks.push(check('door', 'knowledge', '集齐三把钥匙才开门', doorTiming,
      thirdAdd === undefined ? '没有观察到第三把钥匙加入' : `开门广播 ${opens.length} 次；第三把钥匙在第 ${thirdAdd} 帧加入`))
  }
  if (step >= 1 && step < 2) {
    checks.push(check('cooldown', 'knowledge', '地刺不再连续扣血', spaced,
      gaps.length === 0 ? (hits.length === 1 ? '只扣了 1 次血' : '没有连续扣血记录') : `相邻扣血间隔（帧）：${gaps.join('、')}`))
  }
  if (step === 0) {
    checks.push(check('victory', 'stage', '通关条件成立', victory,
      victory ? '状态 2，胜利庭院背景，广播胜利' : `状态 ${state}，最后背景 ${backdrops.at(-1) ?? '未知'}，胜利广播 ${win.length} 次`))
  }
  return toCourseJudgment(
    checks,
    `背包 ${collected} 项，扣血 ${hits.length} 次，状态 ${state}，最后背景 ${backdrops.at(-1) ?? '未知'}。`,
    '三把钥匙才开门，地刺有冷却，通关后按 R 能回到最初状态。',
    '城堡冒险还没有完成：先检查开门数量和地刺冷却，再处理 R 键的完整复位。',
  )
}

export function FantasyCastleCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
