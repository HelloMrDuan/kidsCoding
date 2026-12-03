'use client'

import { check, listsOf, runG3Project, saysOf, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment } from '../../golden-scratch/scratch-course-editor'
import { course } from './l04-feedback.course'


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
