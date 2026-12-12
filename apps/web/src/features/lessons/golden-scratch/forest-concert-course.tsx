'use client'

import { observeForestConcert } from './concert-runtime'
import { FOREST_CONCERT_STARTER_LINE, course } from './forest-concert-course.course'
import { ScratchCourseEditor, type CourseJudgment } from './scratch-course-editor'

export { FOREST_CONCERT_STARTER_LINE }

export async function judge(bytes: ArrayBuffer, step: number, observed: boolean): Promise<CourseJudgment> {
  const result = await observeForestConcert(bytes)
  if (result.reachedFrameCap) return { passed: false, detail: '开场脚本还在继续。检查是否有多余的重复或等待。' }
  const grass = result.backdrop === '绿色草地' && result.backdropSwitched
  const bird = result.birdSounds.includes('啾啾')
  if (step === 0) return {
    passed: grass,
    detail: grass ? '绿旗后，舞台真的换成了绿色草地。' : `绿旗后看到的是${result.backdrop ?? '空背景'}。检查舞台脚本。`,
  }
  if (step === 1) return { passed: bird, detail: bird ? '点小鸟时，播放了啾啾。' : '没有听到小鸟的啾啾，检查事件和音效。' }
  if (step === 2) return {
    passed: result.bellCount === 3,
    observed: result.bellCount === 3,
    detail: result.bellCount === 3 ? '这次记录到三声开幕铃。下一关修好它。' : `这次开幕铃响了 ${result.bellCount} 次。请先观察重复三次的原程序。`,
  }
  if (!observed || !grass || result.bellCount !== 1) return {
    passed: false, detail: `本次开幕铃响了 ${result.bellCount} 次。请让绿旗换上绿色草地，并只响一声开幕铃。`,
  }
  if (step === 3) return { passed: true, detail: '绿色草地出现，开幕铃只响了一声。' }
  const newLine = result.catLine?.trim()
  const complete = bird && !!newLine && newLine !== FOREST_CONCERT_STARTER_LINE
  return {
    passed: complete,
    detail: complete ? '音乐会开幕了：换好背景、响一声铃，小鸟唱歌，主持人说出了你的开场词。' : '保留小鸟的啾啾声，再让小橘猫说一句你自己写的主持词。',
  }
}

export function ForestConcertCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
