'use client'

import { check, listsOf, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment } from '../../golden-scratch/scratch-course-editor'
import { course } from './l03-playtest.course'


function perRun(trace: Awaited<ReturnType<typeof runG3Project>>, run: number) {
  let score = 0
  const successes: { score: number; text: string }[] = []
  const scores: number[] = []
  for (const event of trace.events) {
    if (event.run !== run) continue
    if (event.type === 'var' && event.name === '分数') {
      score = Number(event.value)
      scores.push(score)
    }
    if (event.type === 'say' && event.text.includes('试玩成功')) successes.push({ score, text: event.text })
  }
  const final = Number(varsOf(trace, '分数', run).at(-1)?.value ?? -1)
  const records = (listsOf(trace, '收集记录', run).at(-1)?.value ?? []).map(Number)
  return { final, scores, successes, records }
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 520,
    runs: 2,
    seed: 20261201,
    drive: ({ targets }) => {
      const all = targets()
      const star = all.find((target) => target.name === '星星')
      const player = all.find((target) => target.name === '玩家')
      const keys: Record<string, boolean> = {}
      if (star && player) {
        if (player.x < star.x - 6) keys['right arrow'] = true
        else if (player.x > star.x + 6) keys['left arrow'] = true
      }
      return { keys }
    },
  })
  const runs = Array.from({ length: trace.runs }, (_, run) => run).map((run) => perRun(trace, run))
  const winOk = runs.every((run) => run.final === 5 && run.successes.length >= 1
    && run.successes.every((item) => item.score === 5))
  const noOverflow = runs.every((run) => run.scores.every((value) => value >= 0 && value <= 5))
  const recordsOk = runs.every((run) => run.records.length === 5
    && run.records.every((value, index) => value === index + 1))
  const badgeOk = runs.every((run) => run.successes.some((item) => item.text.includes('星星徽章')))
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧 × ${trace.runs} 轮，没有报错`),
    check('win', 'task', '集满 5 颗星才通关', winOk,
      `两轮最终分数 ${runs.map((run) => run.final).join(' / ')}，成功播报 ${runs.map((run) => run.successes.length).join(' / ')} 次`),
    check('bound', 'stage', '收集过程没有越界', noOverflow,
      `分数范围 ${runs.map((run) => (run.scores.length ? `${Math.min(...run.scores)}~${Math.max(...run.scores)}` : '无')).join(' / ')}`),
  ]
  if (step >= 1) {
    checks.push(check('records', 'knowledge', '每次收集按顺序记录', recordsOk,
      `收集记录 ${runs.map((run) => run.records.join('、') || '空').join(' / ')}`))
  }
  if (step >= 2) {
    checks.push(check('badge', 'task', '通关后播报星星徽章', badgeOk,
      runs[0]?.successes.at(-1)?.text ?? '没有通关播报'))
  }
  // 检查提示按关卡区分：只提当前关及之前关的任务，不提前要求后续关内容。
  let failLine = '试玩版还没通关：先修通关条件。'
  if (step >= 1) failLine = '试玩版还没通关：先修通关条件，再补收集记录。'
  if (step >= 2) failLine = '试玩版还没通关：先修通关条件，再补收集记录和通关播报。'
  return toCourseJudgment(
    checks,
    `两轮分别收集 ${runs.map((run) => run.final).join(' / ')} 颗星，记录 ${runs.map((run) => run.records.length).join(' / ')} 项。`,
    '集满 5 颗星才通关，收集过程按顺序记录，通关后也播报了徽章。',
    failLine,
  )
}

export function PlaytestCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
