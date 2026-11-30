// G2-U4-L01《游戏规则说明书》课程契约与教学活动。
// 契约字段与 docs/product/p0-kitten-workspace/LESSON-CONTRACT.md 一一对应；本地结构类型与共享 LessonContract 兼容。
//
// 课程文案不含任何标准答案：三级提示逐级给方向、知识点、局部做法，从不给完整积木排列。
// 参考做法只在“通过本关之后”的环节出现（见 reference.ts）。
// 教学定位与数值是【提议】（rulingStatus = 'proposed'），见 docs/curriculum/g2-u4-l01/TEACHING-PLAN.md。
// 课程目标来自台账与详细目录：focusConcept =「变量」；单元第一课，写清控制方法、得分条件、失败条件和重试操作，
// 并用真实运行证明“规则在开局前说完、开局时变量复位”。错误路线 = 规则没说完就开局，或上一局得分没有清零。

import { L01_LESSON_ID, L01_LEVELS, L01_RULE_LINES, type LevelId, type LevelParams } from './params'
import type { CoachDomain, StepCoachKind } from '../workspace/step-coach'

export type L01Contract = {
  lessonId: string
  title: string
  /** 恰 5 条：学什么 / 解决什么问题 / 学完能做什么 / 和上节课的联系 / 当前步骤。 */
  goal5: [string, string, string, string, string]
  brief: string
  step: string
  hints: [string, string, string]
  engine: 'scratch-vm'
  judging: { stageRule: string; taskRule: string; knowledgeRule: string; scopeLabel: '教学定向' | '开放创作' }
  draftKey: `kidscoding-draft:${string}`
}

export const L01_CONTRACT: L01Contract = {  lessonId: L01_LESSON_ID,
  title: '游戏规则说明书',
  goal5: [
    '今天学：用变量记住一局游戏的“得分、生命、时间”，并在每局开始时把它们复位',
    '要解决的问题：同伴第一次玩，不知道怎样操作、怎样得分、怎样算失败；规则必须在开局前说清楚',
    '学完你能：写出一页可执行的规则说明书——四句话按顺序说完，等同伴点击“我知道了”，游戏才开始',
    '和上节课的联系：上一单元你做出了能计分、能倒计时的水果游戏；这节课先让规则和开局变量可靠，再交给别人玩',
    '现在要做：先预测规则顺序，再搭出“说规则 → 等点击 → 开始”的开局脚本，运行并让同伴按说明玩一局',
  ],
  brief: `游戏开始前，水果会安静地停在舞台上方。你要按顺序说清四条规则：${L01_RULE_LINES.join('；')}。四句说完后等同伴点击，游戏才开始；开始时得分、生命、时间必须复位。`,
  step: '先预测，再搭开局脚本，最后运行让同伴按说明玩',
  hints: [
    '先想一想：如果一打开就开局，同伴来得及听完四条规则吗？规则应该在哪一步之前说完？',
    '变量会记住上一局的值：新一局开始前，谁把“得分、生命、时间”重新设回初始值？',
    '把四句“说”按顺序接好，再接“等待点击”，最后才把“开始”设为 1；少任何一句，同伴都会漏掉规则。',
  ],
  engine: 'scratch-vm',
  judging: {
    stageRule: '舞台结果：四句规则都在开局前出现，点击后水果才开始下落；这一局按倒计时或接满 5 颗正常结束',
    taskRule: '任务结果：四句话的顺序与规则说明书一致，等待点击发生在四句之后、开始之前；点击前没有水果移动、没有加分',
    knowledgeRule: '知识证据：开局那一刻得分=0、生命=3、时间=20 都由真实“将变量设为”积木写入，且“开始”只被设为 1 一次；只说明本次程序满足变量复位要求，不等于已经掌握，理解需要进一步解释或练习',
    scopeLabel: '教学定向',
  },
  draftKey: `kidscoding-draft:${L01_LESSON_ID}`,
}

/** 教学定向说明：系统只根据这一次真实运行的行为判定，不代表儿童教学效果已验证。 */
export const L01_ACTIVITY_NOTE =
  '教学定向：本课按“游戏规则说明书”观察一次真实运行——规则是否在开局前说完、点击后游戏是否才开始、开局变量是否复位。这只说明本次程序的行为，不等于已经掌握。'

export function validateL01Contract(c: L01Contract): string[] {
  const errors: string[] = []
  if (!c.lessonId) errors.push('lessonId 缺失')
  if (!c.title) errors.push('title 缺失')
  if (!Array.isArray(c.goal5) || c.goal5.length !== 5 || c.goal5.some(g => !g)) errors.push('goal5 必须恰好 5 条非空')
  if (!Array.isArray(c.hints) || c.hints.length !== 3 || c.hints.some(h => !h)) errors.push('hints 必须恰好 3 条非空')
  if (c.engine !== 'scratch-vm') errors.push('engine 必须是 scratch-vm')
  if (c.draftKey !== `kidscoding-draft:${c.lessonId}`) errors.push('draftKey 与 lessonId 不一致')
  if (!c.judging.scopeLabel) errors.push('scopeLabel 缺失')
  return errors
}

export type Prediction = {
  question: string
  /** 数字预测：得分在点击前会变成几。 */
  numberLabel: string
  choiceLabel: string
  choices: [string, string]
}

export type LevelContent = {
  id: LevelId
  layer: 1 | 2 | 3
  layerName: '探索理解' | '独立解决' | '迁移修复'
  title: string
  /** 给孩子看的任务说明：只写目标，不写积木排列。 */
  task: string
  /** 本关“现在要做什么”。 */
  step: string
  /** 本关是否是只读演示（探索层）：脚本固定，孩子只预测和观察。 */
  readOnly: boolean
  prediction?: Prediction
  /** 三级提示：1 方向，2 知识点，3 局部做法。本关专属，不含完整答案。 */
  hints: [string, string, string]
  /** 通过之后才显示的反思问题。 */
  reflection: string[]
  /** 当前关的 StepCoach（OPS-058）：教学方式、知识领域与一个思考问题；三级提示仍用 hints。 */
  coach: { kind: StepCoachKind; domain: CoachDomain; question: string }
}

export function levelSituation(level: LevelParams): string {
  return `本关规则：接到 ${level.winTarget} 颗或倒计时 ${level.timeLimitSeconds} 秒结束；点击开始前水果不会动。`
}

export const L01_CONTENT: Record<LevelId, LevelContent> = {
  explore: {
    id: 'explore',
    layer: 1,
    layerName: '探索理解',
    title: '第一关：先看一局，猜一猜',
    task: `${levelSituation(L01_LEVELS.explore)}下面这段开局脚本已经搭好（只能看，不能改）。先猜一猜：还没点击“我知道了”时，得分会变化吗？再运行，观察四句规则和水果什么时候动。`,
    step: '先写下预测，再运行，观察规则和开局顺序',
    readOnly: true,
    prediction: {
      question: '运行之前先判断：',
      numberLabel: '点击“我知道了”之前，得分是几？',
      choiceLabel: '四句规则和水果下落，哪一个先发生？',
      choices: ['规则先说完', '水果先下落'],
    },
    hints: [
      '注意看舞台：规则一句一句出现，水果在规则说完、点击之后才开始动。',
      '再看“得分”和“生命”：点击前它们停在初始值，点击后才开始变化。',
      '如果规则没说完水果就动了，同伴会漏掉哪一条？',
    ],
    reflection: [
      '你预测点击前得分是几？真实运行是几？',
      '为什么“等点击”必须放在四句规则之后、开始之前？',
    ],
    coach: { kind: 'learn', domain: 'sequence', question: '先猜一猜：还没点击“我知道了”的时候，得分会变成几？' },
  },
  solve: {
    id: 'solve',
    layer: 2,
    layerName: '独立解决',
    title: '第二关：自己写规则说明书',
    task: `${levelSituation(L01_LEVELS.solve)}用给出的积木搭出开局脚本：按顺序说四条规则，等同伴点击，再把“开始”设为 1。水果游戏和倒计时已经准备好，点击后才会运行。`,
    step: '搭好开局脚本，运行一次，点击让游戏开始，看得分和生命',
    readOnly: false,
    hints: [
      '先想一想：同伴要先听到哪一句，才能知道怎么移动篮子？四句话的顺序就是说明书的顺序。',
      '“等待点击”要放在四句话之后：同伴没听完规则就开局，说明书就没有用。',
      '最后一块才是“开始”：把变量“开始”设为 1；它前面的得分、生命、时间复位由舞台在绿旗时完成。',
    ],
    reflection: [
      '你的四句规则顺序和说明书一致吗？换一个顺序，同伴会误解什么？',
      '为什么开始之前得分必须保持 0？如果上一局的分留着，会发生什么？',
    ],
    coach: { kind: 'solo', domain: 'sequence', question: '先想一想：四句规则、等待点击、开始，哪一步应该放在最后？' },
  },
  transferFix: {
    id: 'transferFix',
    layer: 3,
    layerName: '迁移修复',
    title: '第三关：修好一份坏说明书',
    task: `${levelSituation(L01_LEVELS.transferFix)}下面这份开局脚本有一个毛病：它没有等规则说完就开始了。先运行观察错误，再修好它，让四句规则和等待点击重新生效。`,
    step: '先运行看错误，再修脚本，最后重新运行验证',
    readOnly: false,
    hints: [
      '先看运行：水果是不是在规则还没说完时就动了？哪一块积木让游戏提前开始？',
      '“开始”只能出现在“等待点击”之后。把它移到最后，或者补回漏掉的规则。',
      '修好后重新运行：四句规则 → 等待点击 → 开始，一个都不能少。',
    ],
    reflection: [
      '坏脚本少了哪一步？它会让第一次玩的同伴遇到什么困难？',
      '修好之后，你用什么真实结果证明规则一定在开局前说完？',
    ],
    coach: { kind: 'debug', domain: 'sequence', question: '先猜一猜：按原样运行，水果会在规则说完之前动起来吗？' },
  },
}

export const L01_LEVEL_ORDER: LevelId[] = ['explore', 'solve', 'transferFix']
