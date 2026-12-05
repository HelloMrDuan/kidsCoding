'use client'

import { check, fmt, penOf, proceduresOf, runG3Project, toCourseJudgment, type G3Event } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l01-star-flags.course'

type MotionEvent = Extract<G3Event, { type: 'motion' }>

function starReport(trace: Awaited<ReturnType<typeof runG3Project>>) {
  const calls = proceduresOf(trace)
  const drawn = trace.events.filter((event): event is MotionEvent =>
    event.type === 'motion' && event.steps !== null && event.penDown)
  const groups: MotionEvent[][] = []
  for (let index = 0; index < drawn.length; index += 5) groups.push(drawn.slice(index, index + 5))
  const sizes = calls.map((call) => Number(call.vars.size))
  const follows = calls.length > 0 && groups.length === calls.length &&
    groups.every((group, index) =>
      group.length === 5 && group.every((move) => Math.abs(Number(move.steps) - sizes[index]) < 0.01))
  const increasing = sizes.length >= 2 && sizes.every((size, index) => index === 0 || size > sizes[index - 1])
  const colors = penOf(trace, 'colorParam')
    .map((event) => Number((event.value as { value?: unknown })?.value))
    .filter((value) => Number.isFinite(value))
  const distinctColors = [...new Set(colors)]
  return { calls, drawn, groups, sizes, follows, increasing, colors, distinctColors }
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 120 })
  const report = starReport(trace)
  const sixCalls = report.calls.length === 6
  const shape = report.follows
  const sizeText = report.sizes.map(fmt).join(' → ')
  const starterSequence = report.sizes[0] === 20 && report.sizes[1] - report.sizes[0] === 20
  const checks = [
    check('run', 'stage', '程序跑完', trace.endReason === 'finished' && !trace.error,
      trace.error ?? `六次调用、${report.drawn.length} 次落笔移动，程序正常结束`),
    check('calls', 'task', '六面旗各调用一次', sixCalls, `检测到 ${report.calls.length} 次“画星形”调用`),
    check('pen', 'stage', '画笔真的画了', report.groups.every((group) => group.length === 5) && report.drawn.length === report.calls.length * 5,
      `落笔移动 ${report.drawn.length} 次，应为每次调用 5 次`),
    check('follow', 'knowledge', '移动步数跟着尺寸参数走', shape, `调用尺寸：${sizeText || '未取到'}；每组 5 步是否等于该次尺寸：${shape ? '是' : '否'}`),
    check('grow', 'task', '六颗星星从小到大', report.increasing,
      report.increasing ? `尺寸递增：${sizeText}` : `尺寸序列 ${sizeText || '缺失'} 没有严格递增`),
  ]
  if (step >= 1) {
    checks.push(check('redesign', 'task', '尺寸序列已重新设计', !starterSequence,
      starterSequence ? '序列仍是 20、40、60、80、100、120，请改起始尺寸和增量' : `新序列：${sizeText}`))
  }
  if (step >= 2) {
    const twoArgs = report.calls.every((call) => (call.proccode.match(/%s/g) ?? []).length >= 2)
    const colored = report.distinctColors.length >= 6
    checks.push(check('arg2', 'knowledge', '自制积木多了一个颜色参数', twoArgs,
      twoArgs ? `积木签名：${report.calls[0]?.proccode ?? '未取到'}` : `当前积木签名：${report.calls[0]?.proccode ?? '未取到'}，需要两个参数`))
    checks.push(check('colors', 'task', '六颗星星颜色不同', colored,
      `定义了 ${report.distinctColors.length} 种颜色：${report.distinctColors.map(fmt).join('、') || '无'}`))
  }
  return toCourseJudgment(
    checks,
    `程序在 ${trace.frames} 帧内结束，尺寸序列为 ${sizeText || '空'}。`,
    '六颗星星旗按尺寸长大，并且都用上了自制积木的参数。',
    '还差一点：先让移动步数跟着尺寸参数走，再检查调用序列。',
  )
}

export function StarFlagsCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
