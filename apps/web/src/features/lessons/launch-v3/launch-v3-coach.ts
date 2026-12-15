/**
 * OPS-058: current launch-lesson step coaching.
 *
 * The launch curriculum keeps its lesson-level hintLayers for the legacy
 * classroom, but those layers describe the lesson's main build and are wrong
 * on later steps (notably lesson-12 step 1). This module never uses them:
 * every tier is derived from the current step, its practice/mistake design or
 * the real duo-lesson semantics.
 *
 * `requiredBlockTypes` is treated as "which blocks this step needs", never as a
 * verified execution order. Only the practice design has a validated reference
 * order, so only `practice.hint` may spell one out.
 */
import { getMistakeStep } from '@/content/curriculum/mistake-steps'
import { getPracticeStepFor } from '@/content/curriculum/practice-steps'
import { getKidsBlockLabel, motionVerbForLesson } from '@/features/lessons/blockly/block-labels'

import {
  compactTask,
  createHint,
  debugClue,
  observeQuestion,
  observeTask,
  selfTryHint,
  type CoachDomain,
  type StepCoach,
  type StepCoachKind,
} from '../workspace/step-coach'
import { getLaunchV3Lesson, launchV3DuoMode } from './launch-v3-lessons'

type LaunchStep = NonNullable<ReturnType<typeof getLaunchV3Lesson>>['steps'][number]

function actorName(lessonId: string): string {
  if (launchV3DuoMode(lessonId)) return '两位朋友'
  if (lessonId.startsWith('lesson-07') || lessonId.startsWith('lesson-08') || lessonId.startsWith('lesson-09')) return '蝴蝶'
  return '小狐狸'
}

function launchDomain(lessonId: string): CoachDomain {
  if (launchV3DuoMode(lessonId)) return 'duo'
  if (lessonId.startsWith('lesson-07') || lessonId.startsWith('lesson-08') || lessonId.startsWith('lesson-09')) return 'event'
  return 'story'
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

/** The current step's trigger, read from this step only, never the whole lesson. */
export function launchStepUsesClick(step: LaunchStep): boolean {
  return step.requiredBlockTypes[0] === 'when_clicked'
}

function stepQuestion(lessonId: string, step: LaunchStep, actor: string): string {
  if (launchStepUsesClick(step)) return '先想：这一步要等你点击，还是一开始就运行？'
  if (step.requiredBlockTypes.includes('repeat_twice')) return '先猜一猜：这一次“重复”会让谁多走、走几次？'
  if (step.requiredBlockTypes.includes('switch_character')) return '先猜一猜：切换角色后，下一步动作会交给谁？'
  if (step.requiredBlockTypes.includes('say_line')) return '先猜一猜：这句台词会让谁开口？'
  if (step.requiredBlockTypes.includes('move_right')) return `先猜一猜：运行后${actor}会走到哪里？`
  if (launchV3DuoMode(lessonId)) return '先猜一猜：运行后两位朋友会各自走到哪里？'
  return '先猜一猜：运行后舞台上会发生什么？'
}

/** Concrete, current-step operation. Never a whole-program ordered sequence. */
function concreteHint(labels: string[], domain: CoachDomain): string {
  const parts: string[] = []
  if (labels[0] === '被点击时') parts.push('最上面先放“被点击时”')
  else if (labels[0] === '开始时') parts.push('最上面先放“开始时”')
  if (labels.includes('切换到另一位朋友')) parts.push('在需要换人的位置接“切换到另一位朋友”')
  if (labels.includes('说一句话')) parts.push('在要说话的朋友当前操作时放“说一句话”')
  if (labels.includes('重复 2 次')) parts.push('把要重复的移动放进“重复 2 次”')
  if (parts.length === 0) parts.push('按当前关卡片把这一关需要的积木接好')
  const advice = `${parts.join('；')}，再运行看结果。`
  if (domain === 'duo') {
    return `${advice}“切换”前后的动作分属两位朋友，不会一起重做。`
  }
  return advice
}

function duoHints(lessonId: string, index: number): string[] {
  if (index === 0) {
    return [
      '先看两条轨道，别急着拼。',
      '移动、说话和重复都只作用于当前操作的朋友；“切换角色”之后才轮到下一位。',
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
  const domain = launchDomain(lessonId)
  const labels = blockLabels(lessonId, step)

  let question: string | undefined
  let questionAudioKeySuffix: StepCoach['questionAudioKeySuffix']
  let hints: string[]
  let task = compactTask(step.instruction)
  if (lessonId.startsWith('lesson-12') && stepIndex === 0) {
    // This is the graduation unit's observation step, not the build step: make
    // that explicit so the child does not try to finish the whole show now.
    task = '两个朋友都在 0 步起点。这一关先只观察起点并做预测：切换后“重复”会交给谁？不用拼完整毕业节目。'
  }

  if (practice) {
    question = practice.question
    hints = [
      '先想：这一关和上一关哪里不一样？',
      labels.length > 0 ? `这一关会用到：${labels.join('、')}；先自己排一排先后关系。` : '先自己排一排积木的先后关系。',
      practice.hint,
    ]
  } else if (mistake || (duo !== null && stepIndex === 3)) {
    task = observeTask(domain, actor)
    if (mistake && observedMistake) {
      question = mistake.question
      questionAudioKeySuffix = 'mistake-question'
    } else {
      question = observeQuestion(domain, actor)
    }
    hints = mistake
      ? ['先按原样运行，别急着改。', debugClue(domain, actor), mistake.fix]
      : duoHints(lessonId, stepIndex)
  } else if (duo !== null && stepIndex === 0) {
    question =
      lessonId.startsWith('lesson-11')
        ? '先看两位朋友都在 0 步起点，猜一猜：切换到小熊后，说话会让谁开口？'
        : lessonId.startsWith('lesson-12')
          ? '先看两位朋友都在 0 步起点，猜一猜：切换后接“重复”，重复的移动会交给谁？'
          : '先看两位朋友都在 0 步起点，猜一猜：第一次移动会让谁走？'
    hints = duoHints(lessonId, stepIndex)
  } else if (duo !== null && stepIndex === 4) {
    question = '你想给今天的作品加一个什么动作或一句话？'
    hints = [
      '先决定要让谁做什么。',
      '用“说一句话”或移动收尾；切换后的动作只交给小熊。',
      createHint('duo'),
    ]
  } else if (kind === 'review') {
    question = '先运行一次，看看这一关和上一关哪里一样、哪里不一样？'
    hints = [
      '先运行一次，看看结果。',
      '回想上一关用过的积木和顺序。',
      lessonId.startsWith('lesson-12') && stepIndex === 0
        ? '先只放“开始时”，运行观察两位朋友是不是都还在 0 步；再猜“重复”归谁，本关不用拼新积木。'
        : concreteHint(labels, domain),
    ]
  } else {
    question = stepQuestion(lessonId, step, actor)
    hints = [
      `先想：这一关要让${actor}做什么？`,
      labels.length > 0 ? `这一关会用到：${labels.join('、')}；先想想它们应该出现的先后关系。` : '先看看工具箱里有哪些积木。',
      labels.length > 0 ? concreteHint(labels, domain) : '按当前关的指导拼好，再运行看结果。',
    ]
    if (kind === 'solo') {
      hints[2] = selfTryHint(actor, domain)
    }
  }

  return { kind, domain, task, question, questionAudioKeySuffix, hints }
}
