import type { ConcertObservation } from '@/features/lessons/golden-scratch/concert-runtime'
import { observeForestConcert } from '@/features/lessons/golden-scratch/concert-runtime'
import { FOREST_CONCERT_STARTER_LINE } from '@/features/lessons/golden-scratch/forest-concert-course.course'
import type { CourseJudgment } from '@/features/lessons/golden-scratch/scratch-course-editor'

export type ForestConcertPracticeKind = 'basic' | 'advanced' | 'creative'

function grass(result: ConcertObservation) {
  return result.backdrop === '绿色草地' && result.backdropSwitched
}

function birdSings(result: ConcertObservation) {
  return result.birdSounds.includes('啾啾')
}

/**
 * Practice-only acceptance for G2-U1-L03. Every branch reads the same real
 * `observeForestConcert` run as the classroom; practice combines the real
 * signals instead of adding a second static checker.
 *
 * Advanced is two-phase: the child first records the repeated bell (observed),
 * then fixes it to one ring on a later check. The editor persists `observed`,
 * so a reload between the two checks keeps the phase.
 */
export function judgeForestConcertPractice(
  kind: ForestConcertPracticeKind,
  result: ConcertObservation,
  observed: boolean,
): CourseJudgment {
  if (result.reachedFrameCap) {
    return { passed: false, detail: '开场脚本还在继续。检查是否有多余的重复或等待。' }
  }
  const grassOk = grass(result)
  const birdOk = birdSings(result)

  if (kind === 'basic') {
    if (grassOk && birdOk) return { passed: true, detail: '绿色草地出现，小鸟也唱出了啾啾。' }
    if (!grassOk) {
      return { passed: false, detail: `绿旗后看到的是${result.backdrop ?? '空背景'}。先让舞台换成绿色草地。` }
    }
    return { passed: false, detail: '背景换好了，但还没有听到小鸟的啾啾。检查小鸟的点击脚本。' }
  }

  if (kind === 'advanced') {
    if (!observed) {
      if (result.bellCount >= 2) {
        return {
          passed: false,
          observed: true,
          detail: `这次记录到开幕铃响了 ${result.bellCount} 次。现在把它修成每次开始只响一次，并让舞台换成绿色草地。`,
        }
      }
      return {
        passed: false,
        detail: `本次开幕铃响了 ${result.bellCount} 次。先保留原来的重复脚本，让开幕铃在一次绿旗里响不止一次，再检查。`,
      }
    }
    if (grassOk && result.bellCount === 1) {
      return { passed: true, detail: '绿色草地出现，开幕铃只响了一声。' }
    }
    if (!grassOk) {
      return { passed: false, detail: `本次开幕铃响了 ${result.bellCount} 次，绿旗后看到的是${result.backdrop ?? '空背景'}。让绿旗换上绿色草地，并只响一声开幕铃。` }
    }
    return { passed: false, detail: `本次开幕铃响了 ${result.bellCount} 次。保留换背景，把重复次数改成 1，让开幕铃只响一声。` }
  }

  const newLine = result.catLine?.trim()
  const complete = grassOk && result.bellCount === 1 && birdOk && !!newLine && newLine !== FOREST_CONCERT_STARTER_LINE
  return {
    passed: complete,
    detail: complete
      ? '绿色草地、只响一次的开幕铃、小鸟的啾啾和你写的开场词都出现了。'
      : '保留小鸟的啾啾声，让绿旗换上绿色草地、开幕铃只响一次，再让小橘猫说一句你自己写的主持词。',
  }
}

/** Real VM entry point used by the practice runner; mirrors the classroom judge shape. */
export async function judgeForestConcertPracticeBytes(
  kind: ForestConcertPracticeKind,
  bytes: ArrayBuffer,
  observed: boolean,
): Promise<CourseJudgment> {
  return judgeForestConcertPractice(kind, await observeForestConcert(bytes), observed)
}
