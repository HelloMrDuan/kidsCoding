'use client'

import { check, clonesOf, motionOf, runG3Project, saysOf, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U3-L02',
  title: '雨滴落下规律',
  story: '云朵不断生成雨滴，可现在的雨滴克隆体一出生就往上飞，落不到地面，落地数一直是 0。先让雨滴真正往下落，再让它们从不同位置出生，最后每落 5 滴报一次雨势。',
  sample: '/scratch-samples/g3-u3-l02-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '雨滴下落完成',
  badge: '天气记录员',
  nextLessonId: 'G3-U3-L03',
  activities: [
    {
      title: '让雨滴往下落',
      goal: '点绿旗，雨滴从云里出来后一直往上走，落地数不增加。把克隆体脚本里的“将 y 坐标增加 8”改成 −8，让雨滴落到地面后计数并消失。',
      prediction: { question: '雨滴从 y=160 出生，要落到 y=−140，y 坐标应该怎么变？', choices: ['每帧增加 8', '每帧减少 8'] },
      hints: [
        '先看雨滴出生时的 y 坐标，再看重复执行直到里的判断。',
        'y 坐标越大越靠上，要往下落就得减少 y。',
        '把增加 8 改成增加 −8，落地后计数并隐藏。',
      ],
    },
    {
      title: '让雨滴从不同位置出生',
      goal: '现在所有雨滴都从同一个位置落下。把出生位置的 x 坐标换成“在 −180 到 180 之间取随机数”，让雨覆盖整片天空。',
      hints: [
        '找到克隆体出生后设置坐标的积木。',
        'x 坐标决定左右位置，用随机数让每滴雨不同。',
        '把固定的 x 换成“在 −180 和 180 之间取随机数”。',
      ],
    },
    {
      title: '每 5 滴报一次雨势',
      goal: '落地数是累加的，用“落地数除以 5 的余数等于 0”判断，每落 5 滴说一次“雨越下越大”。',
      hints: [
        '余数等于 0，说明正好数到 5 的倍数。',
        '在落地计数之后加判断，别放在计数之前。',
        '用“如果 落地数 除以 5 的余数 = 0 就说”。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 240, seed: 20261201 })
  const landed = Number(trace.finalVars['落地数'] ?? 0)
  const spawned = Number(trace.finalVars['雨滴数'] ?? 0)
  const creates = clonesOf(trace, 'create').length
  const deletes = clonesOf(trace, 'delete').length
  const spawnXs = motionOf(trace)
    .filter((event) => event.target.startsWith('雨滴#') && event.op === 'gotoxy' && event.to[1] > 120)
    .map((event) => Math.round(event.to[0]))
  const spread = new Set(spawnXs).size
  const reports = saysOf(trace).filter((event) => event.text === '雨越下越大').length
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('fall', 'task', '雨滴落向地面', landed >= 5 && creates >= 5,
      `生成雨滴 ${spawned}、落地 ${landed}、克隆创建 ${creates}、删除 ${deletes}`),
    check('ground', 'stage', '落地后消失', deletes >= landed && landed > 0,
      `删除克隆体 ${deletes} 次，落地 ${landed} 次`),
  ]
  if (step >= 1) {
    checks.push(check('spread', 'knowledge', '雨滴从不同位置出生', spread >= 5,
      `不同出生 x 坐标 ${spread} 个（需要 5 个以上）`))
  }
  if (step >= 2) {
    checks.push(check('report', 'knowledge', '每 5 滴报告雨势', reports >= 2,
      `“雨越下越大”出现 ${reports} 次（运行 240 帧至少 2 次）`))
  }
  return toCourseJudgment(
    checks,
    `生成 ${spawned} 滴雨，落地 ${landed} 滴，出生位置 ${spread} 种，雨势报告 ${reports} 次。`,
    '雨滴从不同位置落下、落地计数、按数量报告，云和克隆体配合起来了。',
    '雨滴还没有落到地面：先改落下方向，再补随机出生和雨势报告。',
  )
}

export function RainDropsCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
