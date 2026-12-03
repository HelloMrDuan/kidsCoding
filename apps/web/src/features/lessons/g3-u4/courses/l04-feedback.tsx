'use client'

import { check, listsOf, runG3Project, saysOf, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U4-L04',
  title: '三轮用户反馈',
  story: '试玩版做好了，要请三位小伙伴来试玩。按 1、2、3 分别记录他们的反馈。可第三位测试员复制了第二位的话，连编号都忘了改。先把编号改对，再让重复按键不重复记录，最后总结收到了几条反馈。',
  sample: '/scratch-samples/g3-u4-l04-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '反馈收齐了',
  badge: '用户研究员',
  nextLessonId: 'G3-U4-L05',
  activities: [
    {
      title: '改对第三位测试员的编号',
      goal: '按 3 时，反馈墙写的是“第2位：希望有存档”。把这句话改成“第3位：希望有存档”，让三条反馈各自属于一位测试员。',
      prediction: { question: '第三位测试员复制了第二位的话，反馈里会出现什么？', choices: ['两条一样的反馈', '三条不同反馈'] },
      hints: [
        '对比三条反馈的开头编号。',
        '按 3 的那条脚本里写着“第2位”。',
        '把“第2位：希望有存档”改成“第3位：希望有存档”。',
      ],
    },
    {
      title: '重复按键不重复记录',
      goal: '同一个键连按两次，反馈墙会出现两条一样的话。加一个“列表里还没有这句话”的判断，重复按键就不再加。',
      hints: [
        '先在列表里查这句话在不在。',
        '用“列表包含”配合“不成立”。',
        '把加入列表和计数放进“如果 不成立”里面。',
      ],
    },
    {
      title: '总结收到的反馈',
      goal: '三条反馈都记下后，测试员要说“收到 3 条反馈”，提醒大家可以开始改进。连开两轮也要各自从空列表开始。',
      hints: [
        '用反馈数判断是不是已经三条。',
        '在计数之后加一句总结。',
        '绿旗时清空列表和反馈数。',
      ],
    },
  ],
}

type FeedbackTrace = Awaited<ReturnType<typeof runG3Project>>

function perRun(trace: FeedbackTrace, run: number) {
  const notes = (listsOf(trace, '反馈', run).at(-1)?.value ?? []).map(String)
  const count = Number(varsOf(trace, '反馈数', run).at(-1)?.value ?? -1)
  const said = saysOf(trace).filter((event) => event.run === run).map((event) => event.text)
  return { notes, count, said }
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 220,
    runs: 2,
    seed: 20261201,
    drive: ({ frame }) => {
      const local = frame % 220
      const keys: Record<string, boolean> = {}
      if (local === 10 || local === 20) keys['1'] = true
      if (local === 60) keys['2'] = true
      if (local === 100) keys['3'] = true
      return { keys }
    },
  })
  const runs = Array.from({ length: trace.runs }, (_, run) => run).map((run) => perRun(trace, run))
  const hasAllNumbers = runs.every((run) => ['第1位', '第2位', '第3位'].every((label) =>
    run.notes.some((note) => note.startsWith(label))))
  const distinctOk = runs.every((run) => new Set(run.notes.filter((note) => note.startsWith('第1位') || note.startsWith('第2位') || note.startsWith('第3位'))).size === 3)
  const dedupeOk = runs.every((run) => run.notes.length === 3 && new Set(run.notes).size === 3 && run.count === 3)
  const summaryOk = runs.every((run) => run.said.some((text) => text.includes('收到 3 条反馈')))
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧 × ${trace.runs} 轮，没有报错`),
    check('three', 'task', '三条反馈都收齐了', hasAllNumbers && distinctOk,
      `反馈墙：${runs[0]?.notes.join(' / ') || '空'}`),
  ]
  if (step >= 1) {
    checks.push(check('dedupe', 'knowledge', '重复按键不重复记录', dedupeOk,
      `两轮列表长度 ${runs.map((run) => run.notes.length).join(' / ')}，反馈数 ${runs.map((run) => run.count).join(' / ')}（按了 1 两次）`))
  }
  if (step >= 2) {
    checks.push(check('summary', 'task', '最后总结收到三条反馈', summaryOk,
      runs[0]?.said.at(-1) ?? '没有总结'))
  }
  // 检查提示按关卡区分：只提当前关及之前关的任务，不提前要求后续关内容。
  let failLine = '反馈墙还没收齐：先把第三位测试员的编号改对。'
  if (step >= 1) failLine = '反馈墙还没收齐：先把第三位测试员的编号改对，再补去重。'
  if (step >= 2) failLine = '反馈墙还没收齐：先把第三位测试员的编号改对，再补去重和总结。'
  return toCourseJudgment(
    checks,
    `两轮反馈各 ${runs.map((run) => run.notes.length).join(' / ')} 条，反馈数 ${runs.map((run) => run.count).join(' / ')}。`,
    '三位测试员的反馈都收齐了，重复按键不会重复记录，也做了总结。',
    failLine,
  )
}

export function FeedbackWallCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
