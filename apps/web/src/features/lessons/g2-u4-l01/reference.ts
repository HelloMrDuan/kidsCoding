// 通过本关之后才出现的“你的做法 / 别的做法”，以及探索关演示程序与迁移关的毛病程序。
// 完整参考做法属于“事后节点”（LESSON-CONTRACT / DESIGN §四）：学生在没有通过本关之前，
// 界面不得调用或渲染本模块的“别的做法”输出。演示程序与毛病程序是关卡内容本身，不受此限。
//
// 本课的开局脚本顺序由规则说明书固定：四句话 → 等待点击 → 开始。可变的只有“哪几句、放在哪里”，
// 因此“别的做法”只列确实能通过的真实写法（由 E2E 的真实 VM 验证），不编造写法。

import { L01_RULE_LINES, type LevelParams } from './params'
import { BUGGY_PROGRAM, DEMO_PROGRAM, type Block, type Program } from './program'

export type Alternative = { title: string; program: Program }

/** 参考做法：四句规则按顺序说完 → 等待同伴点击 → 将“开始”设为 1。 */
export function referenceProgram(level?: LevelParams): Program {
  void level
  return DEMO_PROGRAM
}

/** 探索关的固定演示程序 = 参考做法。 */
export const DEMO_PROGRAM_LEVEL = 'explore'

/** 迁移关的毛病程序：没有等待点击，规则说到一半就开局。 */
export function buggyProgram(level?: LevelParams): Program {
  void level
  return BUGGY_PROGRAM
}

/** 能通过本关的写法。顺序固定，因此只有参考做法这一种排列；界面不得把它显示成“标准答案”。 */
export function alternatives(level?: LevelParams): Alternative[] {
  return [{ title: '参考做法：四句规则 → 等待点击 → 开始=1', program: referenceProgram(level) }]
}

function describeBlock(block: Block): string {
  if (block.t === 'say') return `说：${L01_RULE_LINES[block.line]}`
  if (block.t === 'waitclick') return '等待〈鼠标被按下〉'
  return '将“开始”设为 1'
}

/** 把孩子自己的程序写成几行文字，供“你的做法”显示。 */
export function describeProgram(program: Program): string {
  const lines: string[] = []
  for (const script of program.scripts) {
    if (script.hat !== 'flag') continue
    lines.push('当绿旗被点击')
    for (const block of script.body) lines.push(`  ${describeBlock(block)}`)
  }
  return lines.length > 0 ? lines.join('\n') : '（还没有搭脚本）'
}
