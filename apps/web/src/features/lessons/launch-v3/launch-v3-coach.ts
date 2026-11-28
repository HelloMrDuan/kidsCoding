/**
 * OPS-058: current launch-lesson step coaching.
 *
 * The launch curriculum keeps its lesson-level hintLayers for the legacy
 * classroom, but those layers describe the lesson's main build and are wrong
 * on later steps (notably lesson-12 step 1). This module never uses them:
 * every tier is derived from the current step, its practice/mistake design or
 * the real duo-lesson semantics.
 */
import { getMistakeStep } from '@/content/curriculum/mistake-steps'
import { getPracticeStepFor } from '@/content/curriculum/practice-steps'
import { getKidsBlockLabel, motionVerbForLesson } from '@/features/lessons/blockly/block-labels'

import { createHint, type StepCoach, type StepCoachKind } from '../workspace/step-coach'
import { getLaunchV3Lesson, launchV3DuoMode } from './launch-v3-lessons'

type LaunchStep = NonNullable<ReturnType<typeof getLaunchV3Lesson>>['steps'][number]

function actorName(lessonId: string): string {
  if (launchV3DuoMode(lessonId)) return '两位朋友'
  if (lessonId.startsWith('lesson-07') || lessonId.startsWith('lesson-08') || lessonId.startsWith('lesson-09')) return '蝴蝶'
  return '小狐狸'
}

function launchKind(lessonId: string, step: LaunchStep, index: number, practice: boolean, mistake: boolean): StepCoachKind {
  const duo = launchV3DuoMode(lessonId)
  if (practice) return 'solo'
  if (mistake || (duo !== null && index === 3)) return 'debug'
  if (duo !== null && index === 4) return 'create'
  if (/回顾|观察|预测|比一比/.test(step.title)) return 'review'
  return index === 0 ? 'learn' : 'apply'
}

function blockLabels(lessonId: string, step: LaunchStep): string[] {
  const verb = motionVerbForLesson(lessonId)
  return step.requiredBlockTypes.map((type) => getKidsBlockLabel(type, verb))
}

function duoHints(lessonId: string, index: number): string[] {
  if (index === 0) {
    return [
      '先看两条轨道，别急着拼。',
      '移动积木只交给当前操作的朋友；切换角色后的动作交给下一位。',
      '先选一个猜想，再运行验证；这一关不要求拼新积木。',
    ]
  }
  if (lessonId.startsWith('lesson-11')) {
    return [
      '先按原样运行，看看谁头上的对白不对。',
      '说话和移动一样，只作用于当前操作的朋友。',
      '把“说一句话”挪到“切换角色”之后，再运行。',
    ]
  }
  if (lessonId.startsWith('lesson-12')) {
    return [
      '先按原样运行，看看小熊离礼物还差多远。',
      '“重复”只重复当前角色的移动，不会让狐狸跟着走。',
      '在切换后给小熊补一块移动或“重复”，再运行。',
    ]
  }
  return [
    '先按原样运行，看看谁走过了头、谁还在起点。',
    '移动积木只交给当前操作的朋友，不会让大家一起走。',
    '在两次移动中间插入“切换角色”，删掉多余的移动，再运行。',
  ]
}

export function buildLaunchCoach(lessonId: string, stepIndex: number, observedMistake = false): StepCoach | null {
  const lesson = getLaunchV3Lesson(lessonId)
  const step = lesson?.steps[stepIndex]
  if (!lesson || !step) return null

  const duo = launchV3DuoMode(lessonId)
  const practice = getPracticeStepFor(lessonId, step)
  const mistake = getMistakeStep(lessonId, step.id)
  const kind = launchKind(lessonId, step, stepIndex, Boolean(practice), Boolean(mistake))
  const actor = actorName(lessonId)
  const labels = blockLabels(lessonId, step)

  let question: string | undefined
  let hints: string[]

  if (practice) {
    question = practice.question
    hints = [
      '先想：这一关和上一关哪里不一样？',
      labels.length > 0 ? `这一关会用到：${labels.join('、')}；先自己排一排顺序。` : '先自己排一排积木的顺序。',
      practice.hint,
    ]
  } else if (mistake || (duo !== null && stepIndex === 3)) {
    question = mistake && observedMistake ? mistake.question : '先按原样运行一次，看看舞台上发生了什么？'
    hints = mistake
      ? ['先按原样运行，别急着改。', '看看哪块积木出现得太早或太晚。', mistake.fix]
      : duoHints(lessonId, stepIndex)
  } else if (duo !== null && stepIndex === 0) {
    question = '先看两位朋友的起点，猜一猜：切换角色后，谁还会再走？'
    hints = duoHints(lessonId, stepIndex)
  } else if (duo !== null && stepIndex === 4) {
    question = '你想给今天的作品加一个什么动作或一句话？'
    hints = [
      '先决定要让谁做什么。',
      '用“说一句话”或移动收尾；切换后的动作只交给小熊。',
      createHint(),
    ]
  } else if (kind === 'review') {
    question = '先运行一次，看看这一关和上一关哪里一样、哪里不一样？'
    hints = [
      '先运行一次，看看结果。',
      '回想上一关用过的积木和顺序。',
      '先自己试；还不对，再点开“玩法帮助”看通用操作。',
    ]
  } else {
    const sequence = labels.join(' → ')
    question = labelClickStep(lessonId)
      ? '先想：这一步要等你点击，还是一开始就运行？'
      : `先猜一猜：按这个顺序运行，${actor}最后会停在哪里或说什么？`
    hints = [
      `先想：这一关要让${actor}做什么？`,
      labels.length > 0 ? `这一关会用到：${labels.join('、')}。` : '先看看工具箱里有哪些积木。',
      labels.length > 0
        ? `从工具箱拖出这些积木，按“${sequence}”的顺序接好，再运行；不对就对比舞台结果改一改。`
        : '按当前关的指导拼好，再运行看结果。',
    ]
    if (labelClickStep(lessonId) && labels[0] === '被点击时') {
      hints[1] = '开头用“被点击时”，下面的积木才会等你点。'
    }
    if (labels.includes('切换到另一位朋友')) {
      hints[2] = `${hints[2]}“切换到另一位朋友”后面的动作交给下一位，前面的动作不会重做。`
    }
  }

  return { kind, question, hints }
}

function labelClickStep(lessonId: string): boolean {
  const lesson = getLaunchV3Lesson(lessonId)
  return (lesson?.steps ?? []).some((step) => step.requiredBlockTypes[0] === 'when_clicked')
}
