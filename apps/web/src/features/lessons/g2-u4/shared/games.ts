/**
 * G2-U4 共用的小游戏部件：接水果的篮子/水果/倒计时、开始员、字幕员。
 * 每个部件都是可编辑的真实 Scratch 脚本，课程只决定哪些积木交给学生。
 */

import {
  and,
  changeVar,
  changeXBy,
  changeYBy,
  eq,
  flag,
  forever,
  gotoXY,
  gt,
  hide,
  ifElse,
  lt,
  mouseX,
  multiply,
  or,
  random,
  repeat,
  repeatUntil,
  sayFor,
  setVar,
  setX,
  setY,
  show,
  touching,
  varOf,
  wait,
  waitUntil,
  whenBroadcast,
  yPosition,
} from './project'
import type { BlockNode, ScriptSpec, SpriteSpec } from './project'

export const VAR = {
  score: '得分',
  lives: '生命',
  time: '时间',
  start: '开始',
  level: '关卡',
  speed: '速度',
  status: '状态',
} as const

export const RULE_LINES = [
  '移动篮子接水果',
  '接到水果得 1 分',
  '漏接扣 1 条命',
  '生命到 0 就结束',
] as const

export const WIN_CAPTION = '胜利！你赢得了游戏'
export const LOSE_CAPTION = '失败！生命用完了'

export function basketSprite(): SpriteSpec {
  return {
    name: '篮子',
    costume: 'basket',
    x: 0,
    y: -130,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [flag(), forever([setX(mouseX())])],
      },
    ],
  }
}

/**
 * 游戏引擎统一的“开跑”条件：开始=1 且 时间>0。
 *
 * 只用“开始=1”会有竞态：重新点绿旗时，上一轮遗留的 开始=1 可能先被引擎
 * 读到，水果会带着“时间=0”的旧状态立刻判定游戏结束，第二轮永远跑不起来。
 * 时间被学生脚本正确复位后，这个条件才成立；复位缺了时间，引擎就不会动，
 * 和“游戏没有重新开始”的真实体验一致。
 */
function running(): BlockNode {
  return and(eq(varOf(VAR.start), 1), gt(varOf(VAR.time), 0))
}

/** 会掉落的水果：只有“开始=1”后才开始，碰到篮子得分，否则扣命。 */
export function fruitSprite(): SpriteSpec {
  const miss = or(touching('篮子'), lt(yPosition(), -170))
  const gameOver = or(lt(varOf(VAR.time), 1), lt(varOf(VAR.lives), 1))
  return {
    name: '水果',
    costume: 'fruit',
    x: 0,
    y: 170,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          waitUntil(running()),
          repeatUntil(gameOver, [
            setY(170),
            setX(random(-50, 50)),
            show(),
            repeatUntil(miss, [changeYBy(multiply(-1, varOf(VAR.speed)))]),
            ifElse(
              touching('篮子'),
              [changeVar(VAR.score, 1)],
              [changeVar(VAR.lives, -1)],
            ),
            hide(),
            wait(0.25),
          ]),
        ],
      },
    ],
  }
}

/** 倒计时：开始后每秒把“时间”减 1。 */
export function timerScript(seconds: number, x = 400): ScriptSpec {
  return {
    x,
    y: 0,
    blocks: [
      flag(),
      waitUntil(running()),
      repeat(seconds, [wait(1), changeVar(VAR.time, -1)]),
    ],
  }
}

/** 开始员：点绿旗后稍等一会儿自动把“开始”设为 1（本课不让学生写开始逻辑时使用）。 */
export function startGateSprite(delay = 1): SpriteSpec {
  return {
    name: '开始员',
    costume: 'star',
    x: 205,
    y: 150,
    size: 50,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          setVar(VAR.start, 0),
          wait(delay),
          setVar(VAR.start, 1),
        ],
      },
    ],
  }
}

/** 胜利/失败字幕员：收到两条广播后显示不同字幕。 */
export function captionSprite(winText = WIN_CAPTION, loseText = LOSE_CAPTION): SpriteSpec {
  return {
    name: '字幕员',
    costume: 'sign',
    x: 0,
    y: 120,
    size: 120,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [whenBroadcast('胜利'), sayFor(winText, 4)],
      },
      {
        x: 0,
        y: 120,
        blocks: [whenBroadcast('失败'), sayFor(loseText, 4)],
      },
    ],
  }
}

/** 障碍关卡里的猫咪：从左边走向右边，经过三种障碍。 */
export function catWalkerSprite(extraScripts: ScriptSpec[] = []): SpriteSpec {
  return {
    name: '猫咪',
    costume: 'cat',
    x: -200,
    y: 0,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          gotoXY(-200, 0),
          waitUntil(eq(varOf(VAR.start), 1)),
          repeat(160, [changeXBy(2)]),
        ],
      },
      ...extraScripts,
    ],
  }
}

export { VAR as GAME_VARS }
