// G2-U4-L01《游戏规则说明书》教学参数。
//
// 状态：**提议，待首席裁定**（rulingStatus = 'proposed'）。这些数值是提议值，裁定之前不得描述为“已批准”或“已验证”，
// 也不代表儿童教学效果已验证，课程不得标 completed。
// 所有会影响教学判定的数值只能写在这个文件里；界面、判定、测试都从这里读取，不得在别处复制数字。
// 方案与理由：docs/curriculum/g2-u4-l01/TEACHING-PLAN.md。时序与几何数据来自真实 VM + 真实渲染器的实测，不是估算。
//
// 课程契约（台账 + 详细目录）：focusConcept =「变量」；单元第一课，学生先写清“怎么玩”，
// 再让同伴不靠口头解释完成一局。真实运行部分复用 G2-U3-L06 的接水果游戏：
// 四条规则必须先说完，点击“我知道了”后才开始得分；开局时得分/生命/时间必须复位。
// 错误路线 = 规则没说完就开局，或上一局得分没有清零。

export const L01_LESSON_ID = 'G2-U4-L01'

/** proposed：提议待裁定；pilot-approved：首席批准为试点运行参数；approved：经教学效果验证后的正式参数（目前没有）。 */
export type RulingStatus = 'proposed' | 'pilot-approved' | 'approved'

/** 四条规则就是“游戏规则说明书”，顺序即教学顺序；学生必须按这个顺序说给同伴听。 */
export const L01_RULE_LINES = [
  '移动篮子接水果',
  '接到水果得 1 分',
  '漏接扣 1 条命',
  '生命到 0 就结束',
] as const

export const L01_PARAMS = {
  rulingStatus: 'proposed' as RulingStatus,

  // 舞台（Scratch：x -240..240，y -180..180）
  stageMinX: -240,
  stageMaxX: 240,
  randomMinX: -200,
  randomMaxX: 200,
  spawnY: 170,
  groundY: -160,
  basketY: -90,

  /** 接到几颗水果算这一局完成（只用于收尾，不影响本课判定）。 */
  winTarget: 5,
  pointsPerCatch: 1,
  /** 开局生命值；“漏接扣 1 条命”必须真实发生在 VM 里。 */
  startLives: 3,
  /** 每局倒计时；时间到就结束，学生必须把规则说在开局之前。 */
  timeLimitSeconds: 20,

  // 程序限制（沙箱与编辑器共用同一组数）
  minRepeatTimes: 1,
  maxRepeatTimes: 100,
  minScoreStep: 1,
  maxScoreStep: 9,
  /** 不含“当绿旗被点击”帽子积木；四句规则 + 等待点击 + 开始 + 余量。 */
  maxBlocks: 8,
  maxNesting: 1,
  maxScripts: 1,

  frameCap: 700,
  settleFrames: 5,
  skinWaitMs: 2000,
  randomSeed: 20261130,
} as const

export type LevelId = 'explore' | 'solve' | 'transferFix'

export type LevelParams = {
  id: LevelId
  layer: 1 | 2 | 3
  /** 水果每帧下落的距离。 */
  fruitSpeed: number
  /** 倒计时秒数（虚拟时钟）。 */
  timeLimitSeconds: number
  winTarget: number
}

export const L01_LEVELS: Record<LevelId, LevelParams> = {
  explore: { id: 'explore', layer: 1, fruitSpeed: 10, timeLimitSeconds: L01_PARAMS.timeLimitSeconds, winTarget: L01_PARAMS.winTarget },
  solve: { id: 'solve', layer: 2, fruitSpeed: 10, timeLimitSeconds: L01_PARAMS.timeLimitSeconds, winTarget: L01_PARAMS.winTarget },
  transferFix: { id: 'transferFix', layer: 3, fruitSpeed: 10, timeLimitSeconds: L01_PARAMS.timeLimitSeconds, winTarget: L01_PARAMS.winTarget },
}

export const L01_LEVEL_ORDER: LevelId[] = ['explore', 'solve', 'transferFix']

/** 水果从出生高度落到地面需要的帧数（每次下落 fruitSpeed）。 */
export function fallFrames(level: LevelParams): number {
  return Math.floor((L01_PARAMS.spawnY - L01_PARAMS.groundY) / level.fruitSpeed)
}
