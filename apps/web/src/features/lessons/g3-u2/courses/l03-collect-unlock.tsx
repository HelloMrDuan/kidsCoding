'use client'

import { broadcastsOf, check, costumesOf, listsOf, runG3Project, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l03-collect-unlock.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const runs = step >= 1 ? 2 : 1
  const span = 170
  const trace = await runG3Project(bytes, {
    frames: span,
    runs,
    drive: ({ frame }) => {
      const local = frame % span
      const keys: Record<string, boolean> = local >= 5 && local < 145 ? { 'right arrow': true } : {}
      return { keys }
    },
  })
  const run0 = listsOf(trace, '背包', 0)
  const adds = run0.filter((event) => event.op === 'add')
  const items = adds.map((event) => String(event.item))
  const ordered = items.join('|') === '钥匙1|钥匙2|钥匙3'
  const clear0 = run0.findIndex((event) => event.op === 'clear')
  const firstAdd = run0.findIndex((event) => event.op === 'add')
  const clearsFirst = clear0 >= 0 && firstAdd > clear0
  const run1 = listsOf(trace, '背包', 1)
  const clear1 = run1.findIndex((event) => event.op === 'clear')
  const firstAdd1 = run1.findIndex((event) => event.op === 'add')
  const clearsFirst1 = clear1 >= 0 && firstAdd1 > clear1
  const ends = (list: unknown) => Array.isArray(list) ? list.map(String) : []
  const final0 = ends(trace.finalLists['背包'])
  const hidden = ['钥匙1', '钥匙2', '钥匙3'].every((name) =>
    trace.finalTargets.some((target) => target.name === name && !target.visible))
  const state = Number(trace.finalVars['游戏状态'])
  const doorOpened = costumesOf(trace, '门').some((event) => event.costume === '开门')
  const win = broadcastsOf(trace, '胜利')
  const victory = state === 2 && doorOpened && win.length >= 1
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧、${runs} 次，没有报错`),
    check('collect', 'knowledge', '三把钥匙按顺序进背包', ordered,
      `加入记录：${items.join(' → ') || '无'}`),
    check('hide', 'task', '收集后钥匙消失', hidden,
      hidden ? '三把钥匙都已隐藏' : '还有钥匙留在舞台上'),
    check('count', 'stage', '背包最后有三项', final0.length === 3,
      `结束时背包：${final0.join('、') || '空'}`),
  ]
  if (step >= 1) {
    checks.push(check('clear', 'knowledge', '每次绿旗先清空背包', clearsFirst && clearsFirst1,
      clearsFirst && clearsFirst1 ? '两次运行都在收集前清空了背包' : '收集前没有清空背包，重来会累加'))
    checks.push(check('repeat', 'stage', '两次运行都是三把', ends(trace.finalLists['背包']).length === 3,
      `第二次结束时背包：${ends(trace.finalLists['背包']).join('、') || '空'}`))
  }
  if (step >= 2) {
    const lastBackdrop = trace.events.filter((event) => event.type === 'backdrop').map((event) => event.name).at(-1)
    checks.push(check('door', 'task', '集齐后门打开', doorOpened,
      doorOpened ? '门已换成开门造型' : '没有观察到门换成开门造型'))
    checks.push(check('victory', 'task', '到门口完成关卡', victory,
      victory ? `游戏状态 2，背景${lastBackdrop ?? '未知'}，胜利广播 ${win.length} 次` : `状态 ${state}，背景 ${lastBackdrop ?? '未知'}，胜利广播 ${win.length} 次`))
  }
  return toCourseJudgment(
    checks,
    `背包最终为 ${ends(trace.finalLists['背包']).join('、') || '空'}，收集 ${adds.length} 次。`,
    '钥匙按顺序进背包并隐藏，重来会清空，集齐后门和胜利都接上了。',
    '背包还没有达到本步要求：检查钥匙是否加入列表、是否隐藏，以及清空和开门的位置。',
  )
}

export function CollectUnlockCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
