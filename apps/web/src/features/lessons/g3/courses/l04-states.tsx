'use client'

import {
  check, costumesOf, fmt, motionOf, runG3Project, toCourseJudgment, varsOf, type G3DriveContext, type G3Event,
} from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l04-states.course'

function costumeTimeline(trace: Awaited<ReturnType<typeof runG3Project>>) {
  return costumesOf(trace, '主角').map((event) => ({ frame: event.frame, costume: event.costume }))
}

function costumeAt(timeline: { frame: number; costume: string }[], frame: number) {
  let current = ''
  for (const item of timeline) {
    if (item.frame > frame) break
    current = item.costume
  }
  return current
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  let hurt = false
  const holdWhileHurt = step === 1
  const drive = (context: G3DriveContext) => {
    const state = Number(context.vars()['状态'])
    if (state === 2) hurt = true
    if (hurt && !holdWhileHurt) return {}
    return { keys: { 'right arrow': true } }
  }
  const trace = await runG3Project(bytes, { frames: 260, drive })
  const timeline = costumeTimeline(trace)
  const costumes = [...new Set(timeline.map((item) => item.costume))]
  const states = varsOf(trace, '状态').map((event) => Number(event.value))
  const life = varsOf(trace, '生命')
  const hurtLosses = life.filter((event) => event.by === -1)
  const finalLife = Number(trace.finalVars['生命'])
  const finalState = Number(trace.finalVars['状态'])
  const hero = trace.finalTargets.find((target) => target.name === '主角')
  const spike = trace.finalTargets.find((target) => target.name === '尖刺')
  const moves = motionOf(trace, '主角').filter((event) => event.op === 'changexby' && event.to[0] > event.from[0])
  const hurtMoves = moves.filter((event) => costumeAt(timeline, event.frame) === '受伤').length
  const runMoves = moves.filter((event) => costumeAt(timeline, event.frame) === '奔跑').length
  const touches = trace.events.filter((event): event is Extract<G3Event, { type: 'touch' }> =>
    event.type === 'touch' && event.who === '尖刺' && event.result)

  const checks = [
    check('run', 'stage', '程序跑完', trace.endReason !== 'error' && !trace.error,
      trace.error ?? `按住右键冲向尖刺，${trace.frames} 帧内结束`),
    check('actors', 'stage', '主角和尖刺都在', Boolean(hero && spike),
      hero && spike ? `主角停在 x=${fmt(hero.x)}，尖刺在 x=${fmt(spike.x)}` : '舞台上缺少主角或尖刺'),
    check('state', 'knowledge', '状态在 1 和 2 之间切换', states.includes(1) && states.includes(2),
      `状态变化：${[...new Set(states)].map(fmt).join(' → ') || '无'}`),
    check('costumes', 'task', '三种造型都出现', ['待机', '奔跑', '受伤'].every((name) => costumes.includes(name)),
      `造型变化：${timeline.map((item) => item.costume).join(' → ') || '无'}`),
  ]
  if (step >= 1) {
    checks.push(check('gate', 'knowledge', '受伤时不再向右移动', hurtMoves <= 1,
      hurtMoves <= 1 ? '受伤后没有继续向右移动（允许碰撞当帧的 1 次过渡）' : `受伤状态仍向右移动了 ${hurtMoves} 次`))
    checks.push(check('running', 'stage', '奔跑状态真的在移动', runMoves >= 3,
      `奔跑状态向右移动 ${runMoves} 次`))
  }
  if (step >= 2) {
    checks.push(check('once', 'knowledge', '一次碰撞只扣一点', hurtLosses.length === 1 && finalLife === 2,
      `扣血 ${hurtLosses.length} 次，结束时生命 ${fmt(finalLife)}（应为 2）`))
    checks.push(check('recover', 'task', '受伤后恢复待机', finalState === 0 && states.includes(0),
      `结束时状态 ${fmt(finalState)}，状态历史 ${[...new Set(states)].map(fmt).join(' → ')}`))
    checks.push(check('knockback', 'stage', '受伤后退离尖刺', Boolean(hero && spike) && Math.abs(hero!.x - spike!.x) > 80,
      hero && spike ? `主角与尖刺相距 ${fmt(Math.abs(hero.x - spike.x))}` : '无法测量距离'))
    checks.push(check('touch', 'stage', '真实碰撞被记录', touches.length > 0,
      `尖刺碰撞 ${touches.length} 次`))
  }
  return toCourseJudgment(
    checks,
    `造型依次为 ${timeline.map((item) => item.costume).join(' → ') || '无'}；生命 ${fmt(finalLife)}，状态 ${fmt(finalState)}。`,
    '状态驱动的造型、移动和碰撞反应都正确。',
    '状态还没有完全驱动角色：对照造型和移动记录再调整。',
  )
}

export function StatesCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
