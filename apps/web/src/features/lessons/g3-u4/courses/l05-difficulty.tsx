'use client'

import { check, costumesOf, motionOf, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U4-L05',
  title: '优化玩法与表现',
  story: '试玩反馈说：“一开始还行，后来越玩越无聊。”那就让难度动起来：分数越高，陨石掉得越快；速度变快时陨石还会烫到发红；但速度必须有上限，否则一眨眼就结束。先修好变速，再补表现和上限。',
  sample: '/scratch-samples/g3-u4-l05-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '难度曲线完成',
  badge: '玩法调优师',
  nextLessonId: 'G3-U4-L06',
  activities: [
    {
      title: '让速度跟着分数变快',
      goal: '分数一直在涨，速度却总是 1，因为“分数 × 0”把增长抹掉了。把乘数 0 改成 1，让速度等于 1 加分数。',
      prediction: { question: '分数增加后速度一直停在 1，问题出在哪？', choices: ['速度没有乘上分数', '分数没有增加'] },
      hints: [
        '看看速度是怎么算出来的。',
        '分数乘 0 永远是 0。',
        '把“分数 × 0”改成“分数 × 1”。',
      ],
    },
    {
      title: '速度变快时换成炽热样子',
      goal: '速度超过 6 时，把陨石换成“炽热陨石”造型；速度降回 6 以下时换回“陨石”，让玩家看得出变难了。',
      hints: [
        '用速度判断要不要换造型。',
        '速度大于 6 换炽热造型。',
        '再加一个判断，速度小于 7 换回普通造型。',
      ],
    },
    {
      title: '给速度加上限',
      goal: '速度一直涨下去会变得没法玩。让速度最高停在 12：一旦超过 12 就把它设回 12。',
      hints: [
        '算出新速度之后马上检查。',
        '速度大于 12 时把它设回 12。',
        '把判断放在改变 y 坐标之前。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 1400, runs: 2, seed: 20261201 })
  const runs = Array.from({ length: trace.runs }, (_, run) => run)
  // 同一帧里先“按分数算速度”再“夹到上限”，取该帧最后写入的值才是实际生效速度。
  const speedsOf = (run: number) => {
    const byFrame = new Map<number, number>()
    for (const event of varsOf(trace, '速度', run)) byFrame.set(event.frame, Number(event.value))
    return [...byFrame.values()]
  }
  const growsOk = runs.every((run) => {
    const speeds = speedsOf(run)
    const max = speeds.length ? Math.max(...speeds) : 0
    const monotonic = speeds.every((value, index) => index === 0 || value >= speeds[index - 1])
    return max >= 6 && new Set(speeds).size >= 3 && monotonic
  })
  const moveOk = runs.every((run) => motionOf(trace, '陨石', run).length >= 10)
  const hotOk = runs.every((run) => costumesOf(trace, '陨石', run).some((event) => event.costume === '炽热陨石'))
  const capOk = runs.every((run) => speedsOf(run).every((value) => value <= 12))
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧 × ${trace.runs} 轮，没有报错`),
    check('fall', 'task', '陨石一直往下落', moveOk,
      `陨石位移事件 ${runs.map((run) => motionOf(trace, '陨石', run).length).join(' / ')} 次`),
    check('speed', 'task', '速度会随分数变快', growsOk,
      `最大速度 ${runs.map((run) => Math.max(...speedsOf(run), 0)).join(' / ')}（需要 6 以上）`),
  ]
  if (step >= 1) {
    checks.push(check('costume', 'knowledge', '速度变快时换成炽热样子', hotOk,
      `两轮陨石造型：${runs.map((run) => [...new Set(costumesOf(trace, '陨石', run).map((event) => event.costume))].join('、') || '未切换').join(' / ')}`))
  }
  if (step >= 2) {
    const maxima = runs.map((run) => Math.max(...speedsOf(run), 0))
    checks.push(check('cap', 'task', '速度不超过上限 12', capOk,
      `两轮最大速度 ${maxima.join(' / ')}（上限 12）`))
  }
  // 检查提示按关卡区分：只提当前关及之前关的任务，不提前要求后续关内容。
  let failLine = '难度曲线还没做出来：先让速度跟着分数变快。'
  if (step >= 1) failLine = '难度曲线还没做出来：先让速度跟着分数变快，再补表现。'
  if (step >= 2) failLine = '难度曲线还没做出来：先让速度跟着分数变快，再补表现和上限。'
  return toCourseJudgment(
    checks,
    `两轮最大速度 ${runs.map((run) => Math.max(...speedsOf(run), 0)).join(' / ')}，陨石位移 ${runs.map((run) => motionOf(trace, '陨石', run).length).join(' / ')} 次。`,
    '速度随分数变快，陨石换上了炽热造型，速度也没有超过上限。',
    failLine,
  )
}

export function DifficultyCurveCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
