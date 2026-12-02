'use client'

import { broadcastsOf, check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U2-L02',
  title: '多背景切换',
  story: '城堡有大厅、塔楼、地牢和胜利庭院四张背景。守门人用 1、2、3 三个数字键切换场景，可接收广播的脚本把“出发”和“失败”配错了背景，还忘了把当前背景名记下来。修好场景对照表，再让同一个键按两次不会重复切场景。',
  sample: '/scratch-samples/g3-u2-l02-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '场景切换准确',
  badge: '场景调度员',
  nextLessonId: 'G3-U2-L03',
  activities: [
    {
      title: '把广播和背景对上',
      goal: '依次按 1、2、3，看背景按什么顺序出现。修正舞台接收“出发”“失败”“胜利”广播时使用的背景，让三个场景各就各位。',
      prediction: { question: '“出发”广播应该把舞台切到哪张背景？', choices: ['城堡大厅', '塔楼', '胜利庭院'] },
      hints: [
        '背景的变化由舞台上的“当接收到……”脚本决定。',
        '逐个检查三个接收脚本里的“换成……背景”积木。',
        '出发用塔楼、失败用地牢、胜利用胜利庭院；按 1、2、3 验证。',
      ],
    },
    {
      title: '记住当前背景名',
      goal: '每次切换背景时，把背景名字写进变量“背景名”，让其他脚本知道现在在哪个场景。按完 1、2、3 后，背景名应该是“胜利庭院”。',
      hints: [
        '变量监视器能看到“背景名”当前的值。',
        '在三个接收广播的脚本里，背景切换之后加一块“将背景名设为……”。',
        '三个脚本分别写入对应的背景名，最后按 3 检查。',
      ],
    },
    {
      title: '同一次出发只切一次',
      goal: '连续按两次 1，观察“出发”广播出现了几次。用变量“当前关卡”做判断，让同一个按键在已经处于该关卡时不再广播。',
      hints: [
        '第一次按 1 以后，可以把“当前关卡”设为 1。',
        '在广播前加“如果 当前关卡 ≠ 1”。',
        '条件里面先“将当前关卡设为 1”，再广播出发；再按两次 1 验证只切一次。',
      ],
    },
  ],
}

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
