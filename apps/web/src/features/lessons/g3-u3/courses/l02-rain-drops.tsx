'use client'

import { check, clonesOf, motionOf, runG3Project, saysOf, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l02-rain-drops.course'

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
