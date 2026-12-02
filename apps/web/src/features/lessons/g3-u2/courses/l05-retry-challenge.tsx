'use client'

import { broadcastsOf, check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U2-L05',
  title: '失败后重新挑战',
  story: '勇者一碰到地刺，生命值就像漏水一样往下掉。更要命的是，生命耗光以后按 R 也回不到大厅。先给受伤加冷却，让一次碰撞只扣一条命；再把失败画面和重新挑战的复位接好。',
  sample: '/scratch-samples/g3-u2-l05-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '重新挑战可用',
  badge: '复活管理员',
  nextLessonId: 'G3-U2-L06',
  activities: [
    {
      title: '一次碰撞只扣一条命',
      goal: '按住右方向键冲向地刺，观察生命是不是瞬间掉到 0。“受伤冷却”的判断已经有了，但受伤后没有把它设为 8；补上这一块，让一次碰撞只扣一条命。',
      prediction: { question: '如果不给冷却赋值，勇者在地刺上停一会儿会发生什么？', choices: ['每帧都扣血，很快归零', '只会扣一次血'] },
      hints: [
        '“碰到地刺”的循环每一帧都在检查。',
        '受伤分支里已经有“如果 受伤冷却 = 0”，缺的是把冷却设回 8。',
        '在扣血积木后面加“将 受伤冷却 设为 8”，下面的冷却递减循环就会开始工作。',
      ],
    },
    {
      title: '失败画面和重新挑战',
      goal: '生命归零时切到地牢背景并说“失败”。按 R 键要回到城堡大厅、恢复 3 条生命、回到起点并广播“开始”。',
      hints: [
        '失败和复位是两段脚本，不要混在受伤判断里。',
        '按 R 的脚本里先设生命为 3、回到起点。',
        '再换回城堡大厅背景并广播开始；检查时先失败再按 R。',
      ],
    },
    {
      title: '记录第几次挑战',
      goal: '每次按 R 重新挑战时，把“重试次数”增加 1，并把得分清零，让玩家知道自己挑战了几次。',
      hints: [
        '重试次数只在按 R 时变化。',
        '在按 R 的脚本末尾加“将重试次数增加 1”。',
        '同时检查得分是否回到 0。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const resetting = step >= 1
  const trace = await runG3Project(bytes, {
    frames: resetting ? 300 : 130,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if (frame >= 5 && frame < (resetting ? 260 : 65)) keys['right arrow'] = true
      if (resetting && frame >= 270 && frame < 276) keys.r = true
      return { keys }
    },
  })
  const hits = varsOf(trace, '生命').filter((event) => Number(event.by) < 0)
  const gaps = hits.slice(1).map((event, index) => event.frame - hits[index].frame)
  const spaced = hits.length >= 1 && gaps.every((gap) => gap >= 8)
  const backdrops = trace.events.filter((event) => event.type === 'backdrop').map((event) => event.name)
  const failed = backdrops.includes('地牢')
  const life = Number(trace.finalVars['生命'])
  const retry = Number(trace.finalVars['重试次数'])
  const started = broadcastsOf(trace, '开始')
  const backInHall = backdrops.at(-1) === '城堡大厅'
  const reset = failed && life === 3 && backInHall && started.length >= 1
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('hurt', 'task', '碰到地刺会扣血', hits.length >= 1, hits.length >= 1 ? `共扣血 ${hits.length} 次` : '没有观察到扣血'),
    check('cooldown', 'knowledge', '一次碰撞只扣一条命', spaced,
      gaps.length === 0 ? (hits.length === 1 ? '只扣了 1 次血' : '没有连续扣血记录') : `相邻扣血间隔（帧）：${gaps.join('、')}`),
  ]
  if (step >= 1) {
    checks.push(check('fail', 'stage', '生命归零显示失败', failed,
      failed ? `背景经过：${backdrops.join(' → ')}` : '生命归零后没有切到地牢'))
    checks.push(check('reset', 'task', '按 R 回到大厅重新开始', reset,
      reset ? `生命 ${life}，最后背景城堡大厅，开始广播 ${started.length} 次` : `生命 ${life}，最后背景 ${backdrops.at(-1) ?? '未知'}，开始广播 ${started.length} 次`))
  }
  if (step >= 2) {
    checks.push(check('retry', 'knowledge', '重试次数增加', retry >= 1,
      `重试次数 = ${retry}；按一次 R 应为 1`))
    checks.push(check('score', 'task', '重试后得分清零', Number(trace.finalVars['得分']) === 0,
      `得分 = ${String(trace.finalVars['得分'] ?? '未设置')}`))
  }
  return toCourseJudgment(
    checks,
    `扣血 ${hits.length} 次，生命 ${life}，最后背景 ${backdrops.at(-1) ?? '未知'}，重试次数 ${retry}。`,
    '受伤有冷却，失败会显示，按 R 能完整复位并记录挑战次数。',
    '受伤还没有冷却：先让一次碰撞只扣一条命，再检查失败画面和重新挑战。',
  )
}

export function RetryChallengeCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
