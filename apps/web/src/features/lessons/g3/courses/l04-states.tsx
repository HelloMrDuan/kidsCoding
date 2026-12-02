'use client'

import {
  check, costumesOf, fmt, motionOf, runG3Project, toCourseJudgment, varsOf, type G3DriveContext, type G3Event,
} from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U1-L04',
  title: '角色状态切换',
  story: '训练室里的主角有三种状态：待机、奔跑和受伤。状态变了，造型、移动和碰撞反应都要跟着变。帮主角把“状态”真正用起来。',
  sample: '/scratch-samples/g3-u1-l04-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '状态机训练完成',
  badge: '状态设计师',
  nextLessonId: 'G3-U1-L05',
  activities: [
    {
      title: '修好造型映射',
      goal: '按住右方向键冲向尖刺，主角的造型一直不变。造型映射脚本里，状态 1 的“如果”还空着，状态 2 又错误地换成了待机。给状态 1 拖入“换成奔跑造型”，再把状态 2 改成受伤。',
      hints: [
        '状态变量已经在左上角监视器里，按右键时它会变成 1。',
        '找到“重复执行”里的三段“如果……那么”，看每段切换的造型。',
        '从“外观”拖入“换成奔跑造型”放进状态 1 的空槽，再点开状态 2 的造型下拉框改成受伤。',
      ],
    },
    {
      title: '只在奔跑时移动',
      goal: '现在造型会变了。给移动脚本加上条件：只有状态是 1 时才向右移动。受伤状态不应该继续往前冲。',
      prediction: { question: '受伤时按右方向键，主角应该移动吗？', choices: ['应该继续移动', '不应该移动'] },
      hints: [
        '移动脚本现在只看右方向键。',
        '再加一个条件：状态等于 1。',
        '用“与”把“按下右键”和“状态 = 1”连起来，放进移动判断。',
      ],
    },
    {
      title: '受伤只扣一次并退开',
      goal: '现在碰到尖刺会一直扣生命。改成：碰到时只扣 1 点，向后弹开，等 1 秒恢复待机；同一次碰撞不能反复触发。',
      hints: [
        '尖刺脚本每一帧都在判断，所以会连续扣血。',
        '在判断里再加“状态不是 2”，受伤期间就不会重复进入。',
        '受伤后把 x 减小 60、等待 1 秒，再把状态设回 0。',
      ],
    },
  ],
}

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
