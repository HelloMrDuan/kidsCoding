/**
 * OPS-058: one current-step coaching model shared by the three Blockly V3 slots.
 *
 * The model deliberately carries only the current step's teaching kind, one
 * thinking question, a task that may be rewritten for error labs, and this
 * step's own hints. It never carries a lesson-wide method list, later-step
 * titles or a full working program.
 */
export type StepCoachKind = 'learn' | 'review' | 'apply' | 'solo' | 'debug' | 'create'

/**
 * The real knowledge point a step exercises. Hints are written per domain so a
 * message or rhythm lesson never receives movement-distance advice.
 */
export type CoachDomain = 'movement' | 'message' | 'event' | 'loop' | 'rhythm' | 'sequence' | 'duo' | 'story'

export type StepCoach = {
  kind: StepCoachKind
  domain?: CoachDomain
  /** Child-facing task text for the current step. */
  task?: string
  question?: string
  /** The recording for a question revealed after observing a designed mistake. */
  questionAudioKeySuffix?: 'mistake-question'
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

function actorLabel(actor?: string): string {
  return actor?.trim() || '角色'
}

/**
 * Error-lab task: state the goal and what to observe, never the cause or the
 * fix. The cause and concrete repair stay in tiers 2 and 3.
 */
export function observeTask(domain: CoachDomain, actor?: string): string {
  const who = actorLabel(actor)
  switch (domain) {
    case 'message':
      return '先按原样运行，再按程序里写的触发方式操作一次，看看消息有没有发出去、谁有反应；先不要改积木。'
    case 'event':
      return '先按原样运行，看看每个动作是在什么时候出现的；先不要改积木。'
    case 'loop':
      return '先按原样运行，数一数重复的动作做了几次、每次做了什么；先不要改积木。'
    case 'sequence':
      return '先按原样运行，看看进行到哪一步卡住了；先不要改积木。'
    case 'rhythm':
      return '先按原样运行，听一听或数一数鼓点，看看动作和节奏哪里对不上；先不要改积木。'
    case 'duo':
      return '先按原样运行，看看两位朋友各自做了什么、谁没有按计划行动；先不要改积木。'
    case 'story':
      return '先按原样运行，看看故事走到哪一步和你想的不一样；先不要改积木。'
    case 'movement':
    default:
      return `先按积木区里的程序原样运行一次，看看${who}会往哪里走、最后停在哪里、脸朝哪边；先不要改积木。`
  }
}

/**
 * Error-lab prediction: ask what the child expects to see, never name the
 * planted cause. The original step prediction may mention the missing or
 * swapped block, which would publish the answer before the first run.
 */
export function observeQuestion(domain: CoachDomain, actor?: string): string {
  const who = actorLabel(actor)
  switch (domain) {
    case 'message':
      return '先猜一猜：按原样运行后，消息会发出去吗？谁会有反应？'
    case 'event':
      return `先猜一猜：按原样运行后，${who}会动吗？哪些动作会出现？`
    case 'loop':
      return '先猜一猜：按原样运行后，重复的动作会做几次？每次做了什么？'
    case 'sequence':
      return '先猜一猜：按原样运行后，会卡在哪一步？'
    case 'rhythm':
      return '先猜一猜：按原样运行后，会听到几下鼓声、看到哪些动作？'
    case 'duo':
      return '先猜一猜：按原样运行后，两位朋友会各自做什么？'
    case 'story':
      return '先猜一猜：按原样运行后，故事会怎么发展？'
    case 'movement':
    default:
      return `先猜一猜：按原样运行后，${who}会走到哪里、最后停在哪里、脸朝哪边？`
  }
}

/** Tier 2 of an error lab: point at the knowledge area without giving the fix. */
export function debugClue(domain: CoachDomain, actor?: string): string {
  const who = actorLabel(actor)
  switch (domain) {
    case 'message':
      return '看看发消息的一方是不是真的发出了消息，再看看收消息的一方等的消息是不是同一条。'
    case 'event':
      return '看看动作前面用的是哪种开始或触发积木，它是不是这一步真正需要的。'
    case 'loop':
      return '数一数重复的次数和放进重复里的动作，看看哪一处和你要的次数或顺序不一样。'
    case 'sequence':
      return '对照目标，看看几件事的先后顺序，以及做下一件事前的条件有没有满足。'
    case 'rhythm':
      return '对照鼓点，看看鼓敲了几下、跳了几下，两位乐手是不是在同一拍做同一件事。'
    case 'duo':
      return '看看每一步是谁在动、什么时候切换角色；动作是不是交给了当前操作的朋友。'
    case 'story':
      return '对照故事目标，看看是哪一句台词或哪一个动作让故事偏离了；先只查这一处。'
    case 'movement':
    default:
      return `对照目标，看看${who}是方向不对、走多了还是走少了；先只查你发现的这一处。`
  }
}

/** Tier 3 self-try hint for independent practice, written per knowledge point. */
export function selfTryHint(actor: string, domain: CoachDomain = 'movement'): string {
  const who = actorLabel(actor)
  switch (domain) {
    case 'message':
      return '先自己接一次并运行，看看消息有没有发出去、谁做出了反应；还不对，再检查发送和接收是不是配成一对。'
    case 'event':
      return '先自己接一次并运行，看看动作是在什么时候开始的；还不对，再对照目标检查触发积木是不是这一步需要的。'
    case 'loop':
      return '先自己接一次并运行，数一数重复做了几次、每次做了什么；还不对，再检查重复次数和重复里的动作。'
    case 'sequence':
      return '先自己接一次并运行，看看卡在哪一步；还不对，再对照目标检查动作顺序和前提条件。'
    case 'rhythm':
      return '先自己接一次并运行，数一数鼓点和动作；还不对，再对照节拍检查两位乐手是不是同步。'
    case 'duo':
      return `先自己接一次并运行，看看每一步是谁在动；还不对，再检查切换角色的位置和${who}各自的任务。`
    case 'story':
      return '先自己接一次并运行，看看故事走到哪里和你想的不一样；还不对，再对照目标补上缺少的动作或台词。'
    case 'movement':
    default:
      return `先自己拼一次并运行，看看${who}最后停在哪里；还不对，再对照目标数一数差几步。`
  }
}

/** Tier 3 open-ended hint for creative steps, within the real goal and constraints. */
export function createHint(domain: CoachDomain = 'movement'): string {
  switch (domain) {
    case 'message':
      return '先选好谁发消息、谁回应，再拼一条自己的互动方案；只要真实运行达到目标就算通过，不要求和示例一样。'
    case 'event':
      return '先选好你要在什么时候触发什么动作，再拼一条自己的方案；只要真实运行达到目标就算通过，不要求和示例一样。'
    case 'loop':
      return '先选好要重复的动作和次数，再拼一条自己的方案；只要真实运行达到目标就算通过，不要求和示例一样。'
    case 'sequence':
      return '先决定要做哪几件事、按什么顺序做，再拼一条自己的方案；只要真实运行达到目标就算通过，不要求和示例一样。'
    case 'rhythm':
      return '先选好鼓点组合和要同步的动作，再拼一条自己的节奏方案；只要真实运行达到目标就算通过，不要求和示例一样。'
    case 'duo':
      return '先决定两位朋友各自做什么、什么时候切换，再拼一条自己的方案；只要真实运行达到目标就算通过，不要求和示例一样。'
    case 'story':
      return '先决定故事要经过哪些场景、谁说什么，再拼一条自己的方案；只要真实运行达到目标就算通过，不要求和示例一样。'
    case 'movement':
    default:
      return '先选好你要走到的目标位置或路线，再拼一条自己的方案；只要真实运行达到目标就算通过，不要求和示例一样。'
  }
}
