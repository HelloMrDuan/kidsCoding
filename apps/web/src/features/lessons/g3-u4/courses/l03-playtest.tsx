'use client'

import { check, listsOf, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U4-L03',
  title: '完成试玩版本',
  story: '主角和世界都准备好了，该让游戏真正能玩了。星星会在森林里不断出现，玩家用左右方向键去碰它，碰到就加一分，集满 5 颗星通关。可现在的通关条件写成“分数 = 0”，开局一颗星都没收集就宣布成功。修好它，再补上收集记录和通关播报。',
  sample: '/scratch-samples/g3-u4-l03-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '试玩版通过',
  badge: '试玩测试员',
  nextLessonId: 'G3-U4-L04',
  activities: [
    {
      title: '集满 5 颗星才通关',
      goal: '分数从 0 开始，开局就满足“分数 = 0”，游戏立刻宣布成功。把通关判断右边的 0 改成目标 5，让玩家真的集满 5 颗星才算赢。',
      prediction: { question: '通关判断写成“分数 = 0”会发生什么？', choices: ['开局就宣布成功', '要集满 5 颗才通关'] },
      hints: [
        '刚点绿旗时分数是多少？',
        '通关判断应该和“目标”一致。',
        '把“分数 = 0”里的 0 改成 5。',
      ],
    },
    {
      title: '记录每次收集',
      goal: '每收集一颗星，就把当前分数加入“收集记录”列表。列表应该是 1、2、3、4、5，按顺序记录。',
      hints: [
        '在加分之后马上记录。',
        '列表按顺序保存每一次收集。',
        '用“将 分数 加入 收集记录”。',
      ],
    },
    {
      title: '通关后播报徽章',
      goal: '通关时不仅要说成功，还要说出“获得星星徽章”。让通关播报是一条完整的句子。',
      hints: [
        '找到分数等于 5 时说的那句话。',
        '在成功句子里补上奖励。',
        '把“说 试玩成功：收集到 5 颗星”改成包含“获得星星徽章”。',
      ],
    },
  ],
}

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
