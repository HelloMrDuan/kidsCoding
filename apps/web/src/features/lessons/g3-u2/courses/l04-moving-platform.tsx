'use client'

import { check, runG3Project, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U2-L04',
  title: '制作移动平台',
  story: '塔楼电梯是一块会来回巡逻的石台。现在石台只会一直向右跑，跑到舞台外也不回头，勇者踩上去就会一直往下掉。先改对右边界的速度方向，再让勇者站稳并跟着它走，最后给勇者加一个起跳动作。',
  sample: '/scratch-samples/g3-u2-l04-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '移动平台完成',
  badge: '机关工程师',
  nextLessonId: 'G3-U2-L05',
  activities: [
    {
      title: '让石台来回巡逻',
      goal: '点绿旗，石台一直向右跑出舞台。找到“如果 x 坐标 > 120”里的“将平台速度设为 2”，把它改成 -2，让石台到右边界就回头。',
      prediction: { question: '石台走到右边以后，速度应该怎么变？', choices: ['继续向右，直到出舞台', '变成负数，往回走'] },
      hints: [
        '速度是正数就往右，变成负数就往左。',
        '在石台的重复执行里，看“如果 x 坐标 > 120”这个判断。',
        '把里面的“将平台速度设为 2”改成 -2，保存后重新运行。',
      ],
    },
    {
      title: '站在平台上不掉下去',
      goal: '石台已经在巡逻，可勇者还是往下掉。让勇者在碰到石台时跟着平台一起横移，并把 y 坐标固定在石台上方。',
      hints: [
        '勇者每一帧都在往下掉，需要在掉下去之后检查是否碰到平台。',
        '在勇者的重复执行里，加“如果碰到 平台，将 x 坐标增加 平台速度”。',
        '再补“如果碰到平台，将 y 坐标设为 平台的 y 坐标 + 25”。',
      ],
    },
    {
      title: '给勇者加起跳',
      goal: '勇者已经能跟着平台走。再加一个动作：站在平台上按空格时向上跳一小段，然后落回平台，不能穿过去。',
      hints: [
        '起跳只在“碰到平台”时允许，避免在空中连跳。',
        '用“如果 按下空格键 并且 碰到平台”。',
        '里面用“重复 5 次：将 y 坐标增加 8、等待 0.04”，让上升看得见。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 200,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if (frame >= 40 && frame < 46) keys.space = true
      return { keys }
    },
  })
  const platformSamples = trace.samples.map((sample) => sample.targets['平台']).filter(Boolean)
  const xs = platformSamples.map((target) => target.x)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const patrolling = xs.length > 20 && maxX - minX >= 100 && maxX <= 140 && minX >= -140
  const bothWays = maxX >= 100 && minX <= -100
  const pairs = trace.samples.filter((sample) => sample.frame >= 20 && sample.frame <= 190 &&
    sample.targets['勇者'] && sample.targets['平台'])
  // 起跳的几帧里勇者故意离开平台，水平跟随只在地面高度上考核。
  const settled = pairs.filter((sample) =>
    Math.abs(sample.targets['勇者'].y - (sample.targets['平台'].y + 25)) <= 12)
  const riding = settled.filter((sample) =>
    Math.abs(sample.targets['勇者'].x - sample.targets['平台'].x) <= 60)
  const rideRatio = settled.length > 0 ? riding.length / settled.length : 0
  const heroPeak = Math.max(...pairs.map((sample) => sample.targets['勇者'].y), -999)
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('patrol', 'task', '石台左右巡逻', patrolling,
      xs.length === 0 ? '没有采集到石台' : `石台 x 从 ${minX.toFixed(0)} 到 ${maxX.toFixed(0)}`),
    check('bounds', 'knowledge', '巡逻不冲出舞台', bothWays && maxX <= 140 && minX >= -160,
      bothWays ? '左右两边都到过，且留在舞台内' : `最左 ${minX.toFixed(0)}、最右 ${maxX.toFixed(0)}，需要两边都走到`),
  ]
  if (step >= 1) {
    checks.push(check('ride', 'knowledge', '勇者跟着平台走', rideRatio >= 0.85,
      `勇者与平台位置匹配的帧占 ${Math.round(rideRatio * 100)}%（需要 85% 以上）`))
    checks.push(check('floor', 'task', '勇者站在平台上方', rideRatio >= 0.85,
      `勇者最高到 y=${heroPeak.toFixed(0)}，平台 y=${platformSamples.at(-1)?.y ?? '未知'}`))
  }
  if (step >= 2) {
    checks.push(check('jump', 'task', '按空格能起跳', heroPeak >= 0,
      `勇者最高到 y=${heroPeak.toFixed(0)}（平台高度附近约 -35）`))
    const landed = pairs.at(-1)
    const landing = landed ? Math.abs(landed.targets['勇者'].y - (landed.targets['平台'].y + 25)) : 999
    checks.push(check('land', 'stage', '起跳后落回平台', landing <= 12,
      landed ? `结束时勇者 y=${landed.targets['勇者'].y.toFixed(0)}、平台 y=${landed.targets['平台'].y.toFixed(0)}` : '没有采集到结尾画面'))
  }
  return toCourseJudgment(
    checks,
    `石台在 x=${minX.toFixed(0)} 到 ${maxX.toFixed(0)} 之间移动，勇者与平台匹配率 ${Math.round(rideRatio * 100)}%，最高 y=${heroPeak.toFixed(0)}。`,
    '石台来回巡逻，勇者能站稳、跟走，也能跳起后落回平台。',
    '平台还没有巡逻：先检查右边界的速度方向，再看勇者的跟随与起跳。',
  )
}

export function MovingPlatformCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
