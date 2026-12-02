'use client'

import { check, runG3Project, saysOf, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l03-dice-probability.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 700,
    seed: 20261201,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if (frame % 16 < 2) keys.space = true
      return { keys }
    },
  })
  const points = varsOf(trace, '点数').map((event) => Number(event.value))
  const rolls = points.length
  const sixes = points.filter((value) => value === 6).length
  const inFaces = rolls >= 20 && points.every((value) => Number.isInteger(value) && value >= 1 && value <= 6)
  const list = (trace.finalLists['结果'] ?? []).map((value) => Number(value))
  const listOk = list.length === rolls && list.every((value, index) => value === points[index])
  const counted = Number(trace.finalVars['六次数'] ?? -1)
  const says = saysOf(trace).map((event) => event.text)
  const report = says.filter((text) => text.includes('6 出现')).length
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('faces', 'task', '六面都有机会', inFaces && sixes >= 1,
      `掷了 ${rolls} 次，范围 ${rolls ? `${Math.min(...points)}~${Math.max(...points)}` : '无'}，6 出现 ${sixes} 次`),
    check('different', 'stage', '结果不是每次都一样', new Set(points).size >= 3,
      `出现过的点数：${[...new Set(points)].sort((a, b) => a - b).join('、') || '无'}`),
  ]
  if (step >= 1) {
    checks.push(check('list', 'knowledge', '每次结果按顺序记录', listOk,
      `列表 ${list.length} 项，掷了 ${rolls} 次${listOk ? '，顺序一致' : '，与掷出顺序不一致'}`))
  }
  if (step >= 2) {
    checks.push(check('count', 'knowledge', '6 的次数统计正确', counted === sixes && report >= 1,
      `六次数=${counted}，实际 ${sixes} 次；播报 ${report} 次`))
  }
  return toCourseJudgment(
    checks,
    `掷了 ${rolls} 次，6 出现 ${sixes} 次，列表 ${list.length} 项，六次数 ${counted}。`,
    '骰子六面都可能出现，结果按顺序记录，6 的次数也统计并播报了。',
    '概率实验还没完成：先修随机范围，再补列表记录和次数播报。',
  )
}

export function DiceProbabilityCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
