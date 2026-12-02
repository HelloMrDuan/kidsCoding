'use client'

import { check, runG3Project, saysOf, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment } from '../../golden-scratch/scratch-course-editor'
import { course, LIBRARY, REASONS } from './l01-idea-spin.course'


export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 600,
    seed: 20261201,
    drive: ({ frame }) => ({ keys: { space: frame % 16 < 2 } }),
  })
  const numbers = varsOf(trace, '点子编号').map((event) => Number(event.value))
  const chosen = varsOf(trace, '选中点子').map((event) => String(event.value))
  const draws = numbers.length
  const inBounds = draws >= 20 && numbers.every((value) => Number.isInteger(value) && value >= 1 && value <= 4)
  const aligned = chosen.length === draws && chosen.every((name, index) => name === LIBRARY[numbers[index] - 1])
  const coverage = new Set(chosen).size === LIBRARY.length
  const savedList = (trace.finalLists['已抽点子'] ?? []).map(String)
  const listOk = savedList.length === draws && savedList.every((name, index) => name === chosen[index])
  const reasonSays = saysOf(trace).filter((event) => event.text.startsWith('理由：'))
  const reasonOk = reasonSays.length >= draws
    && reasonSays.every((event) => REASONS.includes(event.text.slice('理由：'.length)))
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('coverage', 'task', '四个点子都能抽到', inBounds && aligned && coverage,
      `抽了 ${draws} 次，出现 ${[...new Set(chosen)].join('、') || '无'}；编号范围 ${draws ? `${Math.min(...numbers)}~${Math.max(...numbers)}` : '无'}`),
  ]
  if (step >= 1) {
    checks.push(check('record', 'knowledge', '抽过的点子按顺序记录', listOk,
      `已抽点子 ${savedList.length} 项，抽了 ${draws} 次${listOk ? '，顺序一致' : '，与抽出顺序不一致'}`))
  }
  if (step >= 2) {
    checks.push(check('reason', 'task', '每次选择都有理由', reasonOk,
      `理由播报 ${reasonSays.length} 次，对应抽了 ${draws} 次`))
  }
  return toCourseJudgment(
    checks,
    `抽了 ${draws} 次，出现过 ${[...new Set(chosen)].length} 个不同点子，已抽列表 ${savedList.length} 项。`,
    '四个点子都能被抽到，抽过的点子和选择理由都记下来了。',
    '点子转盘还没转全：先修随机范围，再补抽取记录和理由。',
  )
}

export function IdeaSpinCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
