/**
 * OPS-088：已迁移到 golden 工作台（ScratchCourseEditor + 真实 Scratch GUI）的 G2 课后练习课节。
 *
 * 只是一张无依赖的登记表，练习数据（g2-u1/u2/u3-practice）据此给练习打上
 * `platform: 'g2-golden'`，不引入任何 VM 运行时代码。
 *
 * - G2-U1-L03 有独立的 golden 练习判定（g2-golden-practice-checks.ts）；
 * - 其余课节由 g2-golden-legacy-practice.ts 复用课堂真实 VM 观测与 G2_PRACTICE_CHECKS；
 * - G2-U2-L02 课堂尚未迁移（等 OPS-090），不在此表，继续走旧 scratch-g2 实验台。
 */
import type { ScratchPracticeExercise } from './practice-model'

export const G2_LEGACY_GOLDEN_PRACTICE_LESSONS = [
  'G2-U1-L01', 'G2-U1-L02', 'G2-U1-L04', 'G2-U1-L05', 'G2-U1-L06',
  'G2-U2-L01', 'G2-U2-L03', 'G2-U2-L04', 'G2-U2-L05', 'G2-U2-L06',
  'G2-U3-L01',
] as const

export type G2LegacyGoldenPracticeLesson = (typeof G2_LEGACY_GOLDEN_PRACTICE_LESSONS)[number]

export function isG2LegacyGoldenPracticeLesson(id: string): id is G2LegacyGoldenPracticeLesson {
  return (G2_LEGACY_GOLDEN_PRACTICE_LESSONS as readonly string[]).includes(id)
}

type PracticePlatform = NonNullable<ScratchPracticeExercise['platform']>

/** Platform marker for a G2 practice built from this lesson; explicit markers win. */
export function g2PracticePlatform(lessonId: string, explicit?: PracticePlatform): { platform?: PracticePlatform } {
  if (explicit) return { platform: explicit }
  return isG2LegacyGoldenPracticeLesson(lessonId) ? { platform: 'g2-golden' } : {}
}
