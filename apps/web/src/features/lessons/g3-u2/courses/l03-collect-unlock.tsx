'use client'

import { broadcastsOf, check, costumesOf, listsOf, runG3Project, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U2-L03',
  title: '收集与解锁道具',
  story: '城堡走廊里有三把金钥匙，背包用一个列表记录收获。前两把钥匙已经能进背包，第三把却只会喊一声“捡到3”，门也一直打不开。把第三把钥匙真正放进背包并藏起来，让门按数量解锁，最后走到门口完成关卡。',
  sample: '/scratch-samples/g3-u2-l03-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '三把钥匙集齐',
  badge: '道具收藏家',
  nextLessonId: 'G3-U2-L04',
  activities: [
    {
      title: '把钥匙放进背包',
      goal: '向右走跑过三把钥匙，观察背包列表。第三把钥匙碰到勇者时只会说话，仓库里缺了它。把第三把钥匙的分支改成“将钥匙3加入背包”并隐藏，背包最后应依次是钥匙1、钥匙2、钥匙3。',
      prediction: { question: '三把钥匙都收集后，背包列表应该有哪几项？', choices: ['钥匙1、钥匙2、钥匙3', '只有最后一次碰到的钥匙3'] },
      hints: [
        '每个钥匙角色里都有“如果碰到勇者”的判断。',
        '先点选“钥匙3”，看看它的分支是不是只会说话。',
        '把说话换掉：加入“将 钥匙3 加入背包”，再在下面加“隐藏”。',
      ],
    },
    {
      title: '每次重来都清空背包',
      goal: '连点两次绿旗，看看背包会不会变成六项。在绿旗开始时先清空背包，再重新收集，保证两次运行结束都是三把钥匙。',
      hints: [
        '列表不会因为重新点绿旗自动清空。',
        '在舞台或勇者的“当绿旗被点击”脚本最前面，加“删除背包的全部项目”。',
        '连续运行两次，背包都应该是三项。',
      ],
    },
    {
      title: '集齐后打开大门',
      goal: '让门在背包凑齐三把钥匙时换成“开门”造型并广播“开门”。勇者走到门口时，把游戏状态设为 2、换成胜利庭院背景。',
      hints: [
        '门已经有“如果背包长度 = 3”的循环，可以先检查这里的数量。',
        '集齐后接“换成开门造型”和“广播 开门”。',
        '勇者再判断“碰到门 并且 背包长度 = 3”，切换到胜利庭院。',
      ],
    },
  ],
}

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
