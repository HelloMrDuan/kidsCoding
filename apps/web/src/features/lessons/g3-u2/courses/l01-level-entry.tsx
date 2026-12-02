'use client'

import { broadcastsOf, check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U2-L01',
  title: '设计关卡入口',
  story: '奇幻城堡的大门贴着“按空格出发”的路牌。可现在的程序一按空格只改了个数字，背景没换、守卫也没收到出发信号。把入口的状态、背景和广播接成一条线，再想办法让重复按键不会把冒险重开一次。',
  sample: '/scratch-samples/g3-u2-l01-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '城堡入口打通',
  badge: '关卡设计师',
  nextLessonId: 'G3-U2-L02',
  activities: [
    {
      title: '让入口连成一条线',
      goal: '点绿旗，按空格。把“游戏状态设为 1”之后缺的两步补上：切到塔楼背景，并广播“出发”给其他角色。',
      prediction: { question: '按下空格后，背景和游戏状态应该同时变化吗？', choices: ['应该同时变化，才叫入口打通', '背景可以晚一点，状态先变'] },
      hints: [
        '入口不只是改状态，还要让画面和伙伴都知道冒险开始了。',
        '在“当按下空格键”的脚本里，找到“将游戏状态设为 1”的下面。',
        '接上“换成塔楼背景”，再接“广播 出发”。',
      ],
    },
    {
      title: '重复按空格不重开',
      goal: '连按两次空格，看看入口会不会被触发两次。用“游戏状态 = 0”做判断，只有还没出发时才执行入口动作。',
      hints: [
        '第一次按空格后，游戏状态已经是 1 了。',
        '把入口的三块积木放进“如果……那么”里，条件用“游戏状态 = 0”。',
        '再连按两次空格，观察“出发”广播是不是只出现一次。',
      ],
    },
    {
      title: '走到庭院就通关',
      goal: '入口打通以后，让勇者向右走到塔楼尽头（x 大于 150）时，把游戏状态改为 2、换成胜利庭院背景并广播“胜利”。',
      hints: [
        '通关条件要同时满足“走够远”和“冒险已经开始”。',
        '在勇者里新建一个“当绿旗被点击”的循环，用“如果 x 坐标 > 150 并且 游戏状态 = 1”。',
        '满足时接“将游戏状态设为 2”“换成胜利庭院背景”“广播 胜利”，循环里记得加等待。',
      ],
    },
  ],
}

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
