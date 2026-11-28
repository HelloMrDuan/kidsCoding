/**
 * OPS-058: one current-step coaching model shared by the three Blockly V3 slots.
 *
 * The model deliberately carries only the current step's teaching kind, one
 * thinking question and this step's own hints. It never carries a lesson-wide
 * method list, later-step titles or a full working program.
 */
export type StepCoachKind = 'learn' | 'review' | 'apply' | 'solo' | 'debug' | 'create'

export type StepCoach = {
  kind: StepCoachKind
  question?: string
  hints: string[]
}

export const STEP_COACH_LABEL: Record<StepCoachKind, string> = {
  learn: '学一学',
  review: '想一想',
  apply: '试一试',
  solo: '自己做',
  debug: '找一找',
  create: '创一创',
}

/** Generic three-tier help used only by the course drawer, never as a step answer. */
export const V3_GENERIC_HINTS: [string, string, string] = [
  '先读“学习任务”里的当前关卡片，只做这一关。',
  '积木要按从上到下的顺序接好；接错了可以拖动或删掉重接。',
  '按“运行”看真实结果；没达到本关目标就改积木，再运行。',
]

export const V3_CURRENT_STEP_NOTE = '先读“学习任务”里的当前关卡片，完成这一关再前进。'

/** Keep a child-facing task to at most two short sentences. */
export function compactTask(text: string): string {
  const cleaned = text.replace(/这是一个故意的错误[：:，,]?/g, '').replace(/\s+/g, ' ').trim()
  const sentences = cleaned.match(/[^。！？!?]+[。！？!?]?/g) ?? [cleaned]
  const firstTwo = sentences.slice(0, 2).join('').trim()
  return firstTwo.length > 120 ? `${firstTwo.slice(0, 118)}…` : firstTwo
}

/** A safe, non-answer self-try hint for independent practice. */
export function selfTryHint(actor: string): string {
  return `先自己拼一次并运行，看看${actor}最后停在哪里；还不对，再对照目标数一数差几步。`
}

/** A safe, open-ended self-try hint for creative steps. */
export function createHint(): string {
  return '先选好你要的目标或动作，再拼一条自己的方案；只要真实运行达到目标就算通过，不要求和示例一样。'
}
