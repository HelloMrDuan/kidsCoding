// 学生的“开局脚本”：数据模型、校验、指纹。
// 模型只描述 Scratch 积木本身（绿旗、说一句话、等待鼠标点击、将 开始 设为 1），
// 真正执行靠 compile.ts 生成的 Scratch 工程交给真实 Scratch VM（带真实渲染器）。
// 水果下落/接住记分/漏接扣命/倒计时都是课程预置脚本，不在学生模型里。

import { L01_PARAMS, L01_RULE_LINES } from './params'

/** 说第 line 条规则（line 是 L01_RULE_LINES 的下标，文字固定，孩子不能改）。 */
export type SayBlock = { t: 'say'; line: number }
/** 等待鼠标/手指点击：同伴确认“我知道了”。 */
export type WaitClickBlock = { t: 'waitclick' }
/** 将“开始”设为 1：水果游戏从这一帧起才运行。 */
export type StartBlock = { t: 'start' }
export type Block = SayBlock | WaitClickBlock | StartBlock

/** hat 为 null 表示没有接在“当绿旗被点击”下面的散积木：Scratch 不会运行它。 */
export type Script = { hat: 'flag' | null; body: Block[] }
export type Program = { scripts: Script[] }

export const EMPTY_PROGRAM: Program = { scripts: [] }

/** 完整说明书：四句规则按顺序，然后等待点击，最后开始。 */
export const DEMO_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        { t: 'say', line: 0 },
        { t: 'say', line: 1 },
        { t: 'say', line: 2 },
        { t: 'say', line: 3 },
        { t: 'waitclick' },
        { t: 'start' },
      ],
    },
  ],
}

/** 迁移修复关的坏脚本：没有等待点击，规则还没说完就开局。 */
export const BUGGY_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        { t: 'say', line: 0 },
        { t: 'start' },
        { t: 'say', line: 1 },
        { t: 'waitclick' },
        { t: 'say', line: 2 },
        { t: 'say', line: 3 },
      ],
    },
  ],
}

export function countBlocks(blocks: Block[]): number {
  return blocks.length
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n)

function checkBlocks(blocks: unknown, errors: string[], path: string): void {
  if (!Array.isArray(blocks)) {
    errors.push(`${path} 不是积木列表`)
    return
  }
  blocks.forEach((raw, i) => {
    const at = `${path}[${i}]`
    const b = raw as Partial<Block> | null
    if (!b || typeof b !== 'object') {
      errors.push(`${at} 不是积木`)
    } else if (b.t === 'say') {
      const line = (b as SayBlock).line
      if (!isInt(line) || line < 0 || line >= L01_RULE_LINES.length) {
        errors.push(`${at} 的规则编号必须是 0～${L01_RULE_LINES.length - 1} 的整数`)
      }
    } else if (b.t === 'waitclick' || b.t === 'start') {
      // 没有参数，无需检查
    } else {
      errors.push(`${at} 的积木类型不在本课范围内`)
    }
  })
}

/** 返回问题列表；空列表表示程序合法。用于编辑器、草稿恢复和送进沙箱之前。 */
export function validateProgram(program: unknown): string[] {
  const errors: string[] = []
  const p = program as Partial<Program> | null
  if (!p || typeof p !== 'object' || !Array.isArray(p.scripts)) return ['程序格式不对']
  if (p.scripts.length > L01_PARAMS.maxScripts) errors.push(`最多 ${L01_PARAMS.maxScripts} 条脚本`)
  let total = 0
  p.scripts.forEach((script, i) => {
    const s = script as Partial<Script> | null
    if (!s || typeof s !== 'object' || (s.hat !== 'flag' && s.hat !== null)) {
      errors.push(`scripts[${i}] 的开头积木不对`)
      return
    }
    const before = errors.length
    checkBlocks(s.body, errors, `scripts[${i}].body`)
    if (errors.length === before && Array.isArray(s.body)) {
      total += countBlocks(s.body as Block[])
      if (total > L01_PARAMS.maxBlocks) errors.push(`积木最多 ${L01_PARAMS.maxBlocks} 块`)
    }
  })
  return errors
}

/** 会运行的脚本：只有接在“当绿旗被点击”下面的才会被 Scratch 执行，散落的积木不会运行。 */
export function runnableScripts(program: Program): Script[] {
  return program.scripts.filter(s => s.hat === 'flag')
}

/**
 * 程序指纹：整个程序（含散落积木）的稳定文本。任何编辑都会改变它，从严处理：
 * 宁可让旧判定失效，也不让旧判定留在已改过的程序上。不用于判断“行为是否相同”。
 */
export function programFingerprint(program: Program): string {
  return JSON.stringify(program)
}
