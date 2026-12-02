/**
 * G3 真实课堂 judge 注册表（只由客户端练习运行器使用）。
 *
 * 每个 judge 用官方 scratch-vm 运行孩子导出的 .sb3；练习只选择课堂第
 * 1 / 2 / 最后一关的同一判定，不改判定标准、不新增静态判定。
 */
import { judge as judgeG1L01 } from '@/features/lessons/g3/courses/l01-star-flags'
import { judge as judgeG1L02 } from '@/features/lessons/golden-scratch/meteor-course'
import { judge as judgeG1L03 } from '@/features/lessons/g3/courses/l03-backpack'
import { judge as judgeG1L04 } from '@/features/lessons/g3/courses/l04-states'
import { judge as judgeG1L05 } from '@/features/lessons/g3/courses/l05-enemies'
import { judge as judgeG1L06 } from '@/features/lessons/g3/courses/l06-defense'
import { judge as judgeG2L01 } from '@/features/lessons/g3-u2/courses/l01-level-entry'
import { judge as judgeG2L02 } from '@/features/lessons/g3-u2/courses/l02-multi-backdrop'
import { judge as judgeG2L03 } from '@/features/lessons/g3-u2/courses/l03-collect-unlock'
import { judge as judgeG2L04 } from '@/features/lessons/g3-u2/courses/l04-moving-platform'
import { judge as judgeG2L05 } from '@/features/lessons/g3-u2/courses/l05-retry-challenge'
import { judge as judgeG2L06 } from '@/features/lessons/g3-u2/courses/l06-fantasy-castle'
import { judge as judgeG3L01 } from '@/features/lessons/g3-u3/courses/l01-day-night'
import { judge as judgeG3L02 } from '@/features/lessons/g3-u3/courses/l02-rain-drops'
import { judge as judgeG3L03 } from '@/features/lessons/g3-u3/courses/l03-dice-probability'
import { judge as judgeG3L04 } from '@/features/lessons/g3-u3/courses/l04-ball-bounce'
import { judge as judgeG3L05 } from '@/features/lessons/g3-u3/courses/l05-food-chain'
import { judge as judgeG3L06 } from '@/features/lessons/g3-u3/courses/l06-science-board'
import { judge as judgeG4L01 } from '@/features/lessons/g3-u4/courses/l01-idea-spin'
import { judge as judgeG4L02 } from '@/features/lessons/g3-u4/courses/l02-world-stage'
import { judge as judgeG4L03 } from '@/features/lessons/g3-u4/courses/l03-playtest'
import { judge as judgeG4L04 } from '@/features/lessons/g3-u4/courses/l04-feedback'
import { judge as judgeG4L05 } from '@/features/lessons/g3-u4/courses/l05-difficulty'
import { judge as judgeG4L06 } from '@/features/lessons/g3-u4/courses/l06-launch'
import type { CourseJudgment } from '@/features/lessons/golden-scratch/scratch-course-editor'

export type G3Judge = (bytes: ArrayBuffer, step: number, observed?: boolean) => Promise<CourseJudgment>

export const G3_GOLDEN_JUDGES: Record<string, G3Judge> = {
  'G3-U1-L01': judgeG1L01,
  'G3-U1-L02': judgeG1L02,
  'G3-U1-L03': judgeG1L03,
  'G3-U1-L04': judgeG1L04,
  'G3-U1-L05': judgeG1L05,
  'G3-U1-L06': judgeG1L06,
  'G3-U2-L01': judgeG2L01,
  'G3-U2-L02': judgeG2L02,
  'G3-U2-L03': judgeG2L03,
  'G3-U2-L04': judgeG2L04,
  'G3-U2-L05': judgeG2L05,
  'G3-U2-L06': judgeG2L06,
  'G3-U3-L01': judgeG3L01,
  'G3-U3-L02': judgeG3L02,
  'G3-U3-L03': judgeG3L03,
  'G3-U3-L04': judgeG3L04,
  'G3-U3-L05': judgeG3L05,
  'G3-U3-L06': judgeG3L06,
  'G3-U4-L01': judgeG4L01,
  'G3-U4-L02': judgeG4L02,
  'G3-U4-L03': judgeG4L03,
  'G3-U4-L04': judgeG4L04,
  'G3-U4-L05': judgeG4L05,
  'G3-U4-L06': judgeG4L06,
}
