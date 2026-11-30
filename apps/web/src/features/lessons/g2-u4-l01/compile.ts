// 把学生的“开局脚本” + 课程预置的接水果游戏编译成真正的 Scratch 3 工程（project.json 对象）。
// 生成的是 Scratch VM 原生识别的 opcode：event_whenflagclicked、looks_say、control_wait_until、
// sensing_mousedown、operator_equals、data_setvariableto、control_repeat_until、control_if_else、
// motion_setx/sety/changeyby、sensing_mousex、sensing_touchingobject、operator_random、
// data_changevariableby、looks_show/hide。
// 执行完全交给真实 Scratch VM（带真实渲染器），本模块不模拟任何积木行为，也不预先算出碰撞或随机数。

import { fallFrames, L01_PARAMS, L01_RULE_LINES, type LevelParams } from './params'
import { runnableScripts, validateProgram, type Block, type Program } from './program'

/** 沙箱内置的原创 SVG 造型使用的资源 ID（沙箱只接受这三个）。 */
export const L01_ASSETS = {
  backdrop: 'a1b2c3d4e5f60718293a4b5c6d7e8f9a',
  basket: 'b2c3d4e5f6a718293a4b5c6d7e8f9a2b',
  fruit: 'c3d4e5f6a7b829304a5b6c7d8e9f0a2b',
} as const

export const BASKET_NAME = '篮子'
export const FRUIT_NAME = '水果'
export const SCORE_VARIABLE_NAME = '得分'
export const SCORE_VARIABLE_ID = 'kcl1_score'
export const TIME_VARIABLE_NAME = '时间'
export const TIME_VARIABLE_ID = 'kcl1_time'
export const LIVES_VARIABLE_NAME = '生命'
export const LIVES_VARIABLE_ID = 'kcl1_lives'
export const START_VARIABLE_NAME = '开始'
export const START_VARIABLE_ID = 'kcl1_start'

type SbBlock = {
  opcode: string
  next: string | null
  parent: string | null
  inputs: Record<string, unknown>
  fields: Record<string, unknown>
  shadow: boolean
  topLevel: boolean
  x?: number
  y?: number
}

class BlockBuilder {
  readonly blocks: Record<string, SbBlock> = {}
  private n = 0

  private id(): string {
    this.n += 1
    return `${this.prefix}${this.n}`
  }

  private add(id: string, block: SbBlock): string {
    this.blocks[id] = block
    return id
  }

  hat(x: number, y: number): string {
    return this.add(this.id(), {
      opcode: 'event_whenflagclicked', next: null, parent: null, inputs: {}, fields: {},
      shadow: false, topLevel: true, x, y,
    })
  }

  /** 把一串学生积木挂在 parentId 后面，返回第一块的 id。 */
  chain(parentId: string, blocks: Block[]): string | null {
    let prev: string | null = null
    let first: string | null = null
    for (const block of blocks) {
      const id = this.id()
      const common = { next: null, parent: prev ?? parentId, shadow: false, topLevel: false } as const
      if (block.t === 'say') {
        this.add(id, {
          ...common, opcode: 'looks_say',
          inputs: { MESSAGE: [1, [10, L01_RULE_LINES[block.line]]] }, fields: {},
        })
      } else if (block.t === 'waitclick') {
        const cond = this.id()
        this.add(cond, {
          opcode: 'sensing_mousedown', next: null, parent: id, inputs: {}, fields: {},
          shadow: false, topLevel: false,
        })
        this.add(id, { ...common, opcode: 'control_wait_until', inputs: { CONDITION: [2, cond] }, fields: {} })
      } else {
        this.add(id, {
          ...common, opcode: 'data_setvariableto',
          inputs: { VALUE: [1, [10, '1']] }, fields: { VARIABLE: [START_VARIABLE_NAME, START_VARIABLE_ID] },
        })
      }
      if (prev) this.blocks[prev].next = id
      else first = id
      prev = id
    }
    if (first) this.blocks[parentId].next = first
    return first
  }

  constructor(private readonly prefix: string) {}
}

/** 课程预置的舞台脚本：绿旗 → 得分/时间/生命/开始复位 → 重复执行直到 时间 < 1 { 等待 1 秒；时间增加 -1 }。 */
function stageBlocks(level: LevelParams): Record<string, SbBlock> {
  const b: Record<string, SbBlock> = {}
  const put = (id: string, block: SbBlock) => { b[id] = block }
  put('cd_h', { opcode: 'event_whenflagclicked', next: 'cd_s0', parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 0, y: 0 })
  put('cd_s0', {
    opcode: 'data_setvariableto', next: 'cd_st', parent: 'cd_h',
    inputs: { VALUE: [1, [4, '0']] }, fields: { VARIABLE: [SCORE_VARIABLE_NAME, SCORE_VARIABLE_ID] }, shadow: false, topLevel: false,
  })
  put('cd_st', {
    opcode: 'data_setvariableto', next: 'cd_sv', parent: 'cd_s0',
    inputs: { VALUE: [1, [4, String(level.timeLimitSeconds)]] }, fields: { VARIABLE: [TIME_VARIABLE_NAME, TIME_VARIABLE_ID] }, shadow: false, topLevel: false,
  })
  put('cd_sv', {
    opcode: 'data_setvariableto', next: 'cd_sl', parent: 'cd_st',
    inputs: { VALUE: [1, [4, String(L01_PARAMS.startLives)]] }, fields: { VARIABLE: [LIVES_VARIABLE_NAME, LIVES_VARIABLE_ID] }, shadow: false, topLevel: false,
  })
  put('cd_sl', {
    opcode: 'data_setvariableto', next: 'cd_r', parent: 'cd_sv',
    inputs: { VALUE: [1, [4, '0']] }, fields: { VARIABLE: [START_VARIABLE_NAME, START_VARIABLE_ID] }, shadow: false, topLevel: false,
  })
  put('cd_var', {
    opcode: 'data_variable', next: null, parent: 'cd_lt',
    inputs: {}, fields: { VARIABLE: [TIME_VARIABLE_NAME, TIME_VARIABLE_ID] }, shadow: false, topLevel: false,
  })
  put('cd_lt', {
    opcode: 'operator_lt', next: null, parent: 'cd_end',
    inputs: { OPERAND1: [2, 'cd_var'], OPERAND2: [1, [4, '1']] }, fields: {}, shadow: false, topLevel: false,
  })
  put('cd_lvar', {
    opcode: 'data_variable', next: null, parent: 'cd_llt',
    inputs: {}, fields: { VARIABLE: [LIVES_VARIABLE_NAME, LIVES_VARIABLE_ID] }, shadow: false, topLevel: false,
  })
  put('cd_llt', {
    opcode: 'operator_lt', next: null, parent: 'cd_end',
    inputs: { OPERAND1: [2, 'cd_lvar'], OPERAND2: [1, [4, '1']] }, fields: {}, shadow: false, topLevel: false,
  })
  // 时间到或生命到 0，倒计时循环结束（规则第 4 条）。
  put('cd_end', {
    opcode: 'operator_or', next: null, parent: 'cd_r',
    inputs: { OPERAND1: [2, 'cd_lt'], OPERAND2: [2, 'cd_llt'] }, fields: {}, shadow: false, topLevel: false,
  })
  put('cd_w', {
    opcode: 'control_wait', next: 'cd_d', parent: 'cd_r',
    inputs: { DURATION: [1, [5, '1']] }, fields: {}, shadow: false, topLevel: false,
  })
  put('cd_d', {
    opcode: 'data_changevariableby', next: null, parent: 'cd_w',
    inputs: { VALUE: [1, [4, '-1']] }, fields: { VARIABLE: [TIME_VARIABLE_NAME, TIME_VARIABLE_ID] }, shadow: false, topLevel: false,
  })
  put('cd_r', {
    opcode: 'control_repeat_until', next: null, parent: 'cd_sl',
    inputs: { CONDITION: [2, 'cd_end'], SUBSTACK: [2, 'cd_w'] }, fields: {}, shadow: false, topLevel: false,
  })
  return b
}

/** 课程预置的篮子脚本：绿旗 → 一直重复 { 将 x 设为 鼠标的 x }。篮子只左右移动，y 固定。 */
function basketBlocks(): Record<string, SbBlock> {
  const b: Record<string, SbBlock> = {}
  b['bk_h'] = { opcode: 'event_whenflagclicked', next: 'bk_f', parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 0, y: 0 }
  b['bk_mx'] = {
    opcode: 'sensing_mousex', next: null, parent: 'bk_x',
    inputs: {}, fields: {}, shadow: false, topLevel: false,
  }
  b['bk_x'] = {
    opcode: 'motion_setx', next: null, parent: 'bk_f',
    inputs: { X: [2, 'bk_mx'] }, fields: {}, shadow: false, topLevel: false,
  }
  b['bk_f'] = {
    opcode: 'control_forever', next: null, parent: 'bk_h',
    inputs: { SUBSTACK: [2, 'bk_x'] }, fields: {}, shadow: false, topLevel: false,
  }
  return b
}

/**
 * 课程预置的水果游戏脚本：绿旗 → 等“开始”=1 → 一直重复 {
 *   随机出生（x 随机、y 回到顶部、显示）→ 重复下落 N 步 →
 *   如果〈碰到 篮子？〉那么 得分 +1 否则 生命 -1 → 隐藏
 * }
 * 水果只有在学生把“开始”设为 1 之后才动；得分和生命都由真实 VM 计算。
 */
function fruitGameBlocks(level: LevelParams): Record<string, SbBlock> {
  const b: Record<string, SbBlock> = {}
  const put = (id: string, block: SbBlock) => { b[id] = block }
  const common = { next: null, parent: null, shadow: false, topLevel: false } as const
  put('fg_h', { opcode: 'event_whenflagclicked', next: 'fg_w', parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 400, y: 0 })
  put('fg_var', { ...common, opcode: 'data_variable', parent: 'fg_eq', inputs: {}, fields: { VARIABLE: [START_VARIABLE_NAME, START_VARIABLE_ID] } })
  put('fg_eq', {
    ...common, opcode: 'operator_equals', parent: 'fg_w',
    inputs: { OPERAND1: [2, 'fg_var'], OPERAND2: [1, [10, '1']] }, fields: {},
  })
  put('fg_w', { ...common, opcode: 'control_wait_until', parent: 'fg_h', next: 'fg_f', inputs: { CONDITION: [2, 'fg_eq'] }, fields: {} })
  // 时间到或生命到 0，游戏循环结束（规则第 4 条由真实 VM 判断）。
  put('fg_tvar', { ...common, opcode: 'data_variable', parent: 'fg_tlt', inputs: {}, fields: { VARIABLE: [TIME_VARIABLE_NAME, TIME_VARIABLE_ID] } })
  put('fg_lvar', { ...common, opcode: 'data_variable', parent: 'fg_llt', inputs: {}, fields: { VARIABLE: [LIVES_VARIABLE_NAME, LIVES_VARIABLE_ID] } })
  put('fg_tlt', { ...common, opcode: 'operator_lt', parent: 'fg_end', inputs: { OPERAND1: [2, 'fg_tvar'], OPERAND2: [1, [4, '1']] }, fields: {} })
  put('fg_llt', { ...common, opcode: 'operator_lt', parent: 'fg_end', inputs: { OPERAND1: [2, 'fg_lvar'], OPERAND2: [1, [4, '1']] }, fields: {} })
  put('fg_end', { ...common, opcode: 'operator_or', parent: 'fg_f', inputs: { OPERAND1: [2, 'fg_tlt'], OPERAND2: [2, 'fg_llt'] }, fields: {} })
  put('fg_f', { ...common, opcode: 'control_repeat_until', parent: 'fg_w', inputs: { CONDITION: [2, 'fg_end'], SUBSTACK: [2, 'fg_setx'] }, fields: {} })
  // 出生：x 设为随机数 → y 回到顶部 → 显示
  put('fg_rand', {
    ...common, opcode: 'operator_random', parent: 'fg_setx',
    inputs: { FROM: [1, [4, String(L01_PARAMS.randomMinX)]], TO: [1, [4, String(L01_PARAMS.randomMaxX)]] }, fields: {},
  })
  put('fg_setx', { ...common, opcode: 'motion_setx', parent: 'fg_f', next: 'fg_sety', inputs: { X: [2, 'fg_rand'] }, fields: {} })
  put('fg_sety', { ...common, opcode: 'motion_sety', parent: 'fg_setx', next: 'fg_show', inputs: { Y: [1, [4, String(L01_PARAMS.spawnY)]] }, fields: {} })
  put('fg_show', { ...common, opcode: 'looks_show', parent: 'fg_sety', next: 'fg_fallrep', inputs: {}, fields: {} })
  // 下落 N 步
  put('fg_fallrep', {
    ...common, opcode: 'control_repeat', parent: 'fg_show', next: 'fg_if',
    inputs: { TIMES: [1, [6, String(fallFrames(level))]], SUBSTACK: [2, 'fg_fall'] }, fields: {},
  })
  put('fg_fall', { ...common, opcode: 'motion_changeyby', parent: 'fg_fallrep', inputs: { DY: [1, [4, String(-level.fruitSpeed)]] }, fields: {} })
  // 碰到篮子得分，否则扣命
  put('fg_cond', { ...common, opcode: 'sensing_touchingobject', parent: 'fg_if', inputs: { TOUCHINGOBJECTMENU: [1, 'fg_menu'] }, fields: {} })
  put('fg_menu', {
    ...common, opcode: 'sensing_touchingobjectmenu', parent: 'fg_cond',
    inputs: {}, fields: { TOUCHINGOBJECTMENU: [BASKET_NAME, null] }, shadow: true,
  })
  put('fg_if', {
    ...common, opcode: 'control_if_else', parent: 'fg_fallrep', next: 'fg_hide',
    inputs: { CONDITION: [2, 'fg_cond'], SUBSTACK: [2, 'fg_score'], SUBSTACK2: [2, 'fg_life'] }, fields: {},
  })
  put('fg_score', {
    ...common, opcode: 'data_changevariableby', parent: 'fg_if',
    inputs: { VALUE: [1, [4, String(L01_PARAMS.pointsPerCatch)]] }, fields: { VARIABLE: [SCORE_VARIABLE_NAME, SCORE_VARIABLE_ID] },
  })
  put('fg_life', {
    ...common, opcode: 'data_changevariableby', parent: 'fg_if',
    inputs: { VALUE: [1, [4, '-1']] }, fields: { VARIABLE: [LIVES_VARIABLE_NAME, LIVES_VARIABLE_ID] },
  })
  put('fg_hide', { ...common, opcode: 'looks_hide', parent: 'fg_if', inputs: {}, fields: {} })
  // 修正 SUBSTACK2 的父级：Scratch 允许 sub-stack 的 parent 指向 C 型积木
  b['fg_life'].parent = 'fg_if'
  return b
}

function costume(name: string, assetId: string, cx: number, cy: number) {
  return { assetId, name, md5ext: `${assetId}.svg`, dataFormat: 'svg', rotationCenterX: cx, rotationCenterY: cy }
}

function baseTarget() {
  return {
    variables: {}, lists: {}, broadcasts: {}, comments: {}, currentCostume: 0, sounds: [], volume: 100, tempo: 60,
  }
}

export type CompiledProject = ReturnType<typeof compileProject>

/** 程序不合法时抛错：不合法的程序绝不送进 VM。 */
export function compileProject(program: Program, level: LevelParams) {
  const problems = validateProgram(program)
  if (problems.length > 0) throw new Error(`程序不合法：${problems.join('；')}`)

  const builder = new BlockBuilder('ui')
  runnableScripts(program).forEach((script, i) => {
    const hat = builder.hat(0, 200 + i * 220)
    builder.chain(hat, script.body)
  })
  const fruitBlocks = { ...builder.blocks, ...fruitGameBlocks(level) }

  return {
    targets: [
      {
        isStage: true, name: 'Stage', ...baseTarget(),
        variables: {
          [SCORE_VARIABLE_ID]: [SCORE_VARIABLE_NAME, 0],
          [TIME_VARIABLE_ID]: [TIME_VARIABLE_NAME, level.timeLimitSeconds],
          [LIVES_VARIABLE_ID]: [LIVES_VARIABLE_NAME, L01_PARAMS.startLives],
          [START_VARIABLE_ID]: [START_VARIABLE_NAME, 0],
        },
        blocks: stageBlocks(level), layerOrder: 0,
        costumes: [costume('背景', L01_ASSETS.backdrop, 240, 180)],
      },
      {
        isStage: false, name: BASKET_NAME, ...baseTarget(), blocks: basketBlocks(), layerOrder: 1,
        visible: true, x: 0, y: L01_PARAMS.basketY, size: 100, direction: 90,
        draggable: false, rotationStyle: 'all around', costumes: [costume(BASKET_NAME, L01_ASSETS.basket, 40, 20)],
      },
      {
        isStage: false, name: FRUIT_NAME, ...baseTarget(), blocks: fruitBlocks, layerOrder: 2,
        visible: true, x: 0, y: L01_PARAMS.spawnY, size: 100, direction: 90, draggable: false,
        rotationStyle: 'all around', costumes: [costume(FRUIT_NAME, L01_ASSETS.fruit, 20, 20)],
      },
    ],
    monitors: [],
    extensions: [],
    meta: { semver: '3.0.0', vm: '0.2.0', agent: 'KidsCoding G2-U4-L01' },
  }
}
