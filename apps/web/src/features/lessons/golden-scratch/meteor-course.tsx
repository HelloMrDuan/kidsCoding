'use client'

import { hasCompletedFlight, hasRegularBursts, observeMeteorShower } from './meteor-runtime'
import { ScratchCourseEditor, type CourseJudgment } from './scratch-course-editor'
import { course } from './meteor-course.course'


export async function judge(bytes: ArrayBuffer, step: number, sawPile = false): Promise<CourseJudgment> {
  const run = await observeMeteorShower(bytes)
  if (!run.finished) return { passed: false, detail: '流星雨没有按时结束。看看生成循环的次数、等待或退出条件。' }
  if (!run.originalHidden || !hasRegularBursts(run.clones)) return {
    passed: false,
    detail: `检测到 ${run.clones.length} 颗分身。请先隐藏原角色，每 0.3 秒生成一颗，共生成十颗。`,
  }
  if (step === 0) return { passed: true, detail: '发生器按节拍生成了十颗流星。' }
  if (step === 1) {
    const stranded = run.remaining > 0 && run.clones.some(flight => flight.lowestY <= -145)
    return {
      passed: stranded,
      observed: stranded,
      detail: stranded ? `等到程序结束，舞台上还有 ${run.remaining} 颗分身。请修好退场动作。` : '这次没有观察到分身堆在地面。暂时把退场积木移开，再观察一次。',
    }
  }
  if (!sawPile || run.remaining !== 0 || !run.clones.every(hasCompletedFlight)) return {
    passed: false,
    detail: `结束时还有 ${run.remaining} 颗分身。每一颗都要先从高处落到底部，再执行删除。`,
  }
  if (step === 2) return { passed: true, detail: '十颗流星完整落下，并在到底后删除。' }
  return {
    passed: run.usedCustomBlock,
    detail: run.usedCustomBlock ? '你的自制积木执行了，十颗流星完成下落，舞台没有留下分身。' : '流星都退场了。还需要从流星的脚本实际调用自制积木。',
  }
}

export function MeteorCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
