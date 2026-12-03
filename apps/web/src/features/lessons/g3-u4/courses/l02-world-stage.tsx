'use client'

import { check, runG3Project, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U4-L02',
  title: '制作角色与世界观',
  story: '点子想好了，还要把它变成一个世界。主角原本穿着机器人装在太空基地里飘着，可你的游戏发生在森林营地：小猫探险家应该站在地面上，还能向右走到舞台中间。先把世界和角色配对，再调好站位，最后让主角动起来。',
  sample: '/scratch-samples/g3-u4-l02-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '世界搭好了',
  badge: '场景搭建师',
  nextLessonId: 'G3-U4-L03',
  activities: [
    {
      title: '把世界和角色配成一套',
      goal: '背景和主角服装还不搭：现在是太空基地配探险机器人。把背景换成“森林营地”，把主角服装换成“探险小猫”，让它们属于同一个世界。',
      prediction: { question: '森林营地里的主角，应该穿哪套服装？', choices: ['探险机器人', '探险小猫'] },
      hints: [
        '先想清楚游戏发生在哪个世界。',
        '背景和服装都要和这个世界一致。',
        '背景选“森林营地”，服装选“探险小猫”。',
      ],
    },
    {
      title: '让主角站在地面上',
      goal: '主角现在停在 y=40 的半空中。把出生位置调到 y=−80，让他的脚落在森林地面上。',
      hints: [
        'y 越大越靠上，y 越小越靠下。',
        '找到绿旗时设置位置的积木。',
        '把出生 y 坐标从 40 改成 −80。',
      ],
    },
    {
      title: '让主角走到舞台中央',
      goal: '按住右方向键，主角应该向右走，到了 x=180 就停住，不能走出舞台。',
      hints: [
        '需要一条“当按下右方向键”的脚本。',
        '每次按键改变 x 坐标。',
        '走到边界时用判断把 x 限在 180。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 150,
    runs: 2,
    seed: 20261201,
    drive: ({ frame }) => {
      const local = frame % 150
      return { keys: { 'right arrow': local >= 20 && local <= 90 } }
    },
  })
  const runs = Array.from({ length: trace.runs }, (_, run) => run)
  const endOf = (run: number) => trace.samples.filter((sample) => sample.run === run).at(-1)?.targets['主角']
  const backdropsFor = (run: number) => {
    const names: string[] = []
    for (const event of trace.events) {
      if (event.type === 'backdrop' && event.run === run) names.push(event.name)
    }
    return names
  }
  const worldOk = runs.every((run) => backdropsFor(run).at(-1) === '森林营地')
  const costumeOk = runs.every((run) => endOf(run)?.costume === '探险小猫')
  const groundOk = runs.every((run) => {
    const y = endOf(run)?.y ?? Number.NaN
    return Math.abs(y + 80) <= 20
  })
  const walkOk = runs.every((run) => {
    const xs = trace.samples
      .filter((sample) => sample.run === run && sample.targets['主角'])
      .map((sample) => sample.targets['主角'].x)
    const reach = xs.length ? Math.max(...xs) - Math.min(...xs) : 0
    const max = xs.length ? Math.max(...xs) : Number.NaN
    return reach >= 100 && max <= 190
  })
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧 × ${trace.runs} 轮，没有报错`),
    check('world', 'task', '森林舞台搭好了', worldOk && costumeOk,
      `背景：${backdropsFor(0).join(' → ') || '没有切换'}；主角服装：${endOf(0)?.costume ?? '未知'}`),
  ]
  if (step >= 1) {
    checks.push(check('ground', 'knowledge', '主角站在地面上', groundOk,
      `主角最终 y=${endOf(0)?.y ?? '未知'}（目标 −80 附近）`))
  }
  if (step >= 2) {
    const start = trace.samples.find((sample) => sample.run === 0)?.targets['主角']
    const end = endOf(0)
    checks.push(check('walk', 'task', '主角能走到舞台中央', walkOk,
      `主角 x 从 ${start?.x ?? '未知'} 走到 ${end?.x ?? '未知'}（需要前进 100 以上且不超过 190）`))
  }
  // 检查提示按关卡区分：只提当前关及之前关的任务，不提前要求后续关内容。
  let failLine = '角色和世界还没搭好：先换森林舞台和探险装。'
  if (step >= 1) failLine = '角色和世界还没搭好：先换森林舞台和探险装，再调站位。'
  if (step >= 2) failLine = '角色和世界还没搭好：先换森林舞台和探险装，再调站位和走动。'
  return toCourseJudgment(
    checks,
    `背景最终 ${backdropsFor(0).at(-1) ?? '未知'}，主角服装 ${endOf(0)?.costume ?? '未知'}，位置 (${endOf(0)?.x ?? '?'}, ${endOf(0)?.y ?? '?'})。`,
    '森林营地和探险小猫配成了一套，主角站在地上，还能走到舞台中央。',
    failLine,
  )
}

export function WorldStageCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
