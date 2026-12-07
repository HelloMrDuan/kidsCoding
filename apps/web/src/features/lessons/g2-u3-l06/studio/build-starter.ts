/**
 * OPS-075：把 L06 的固定模型编译为真实可编辑的 .sb3 初始作品。
 *
 * 做法与 L02（OPS-042）一致，不另起一套：
 * - 工程结构直接用本课既有的 compileProject(program, level)——
 *   opcode、预置篮子/舞台脚本、坐标与关卡参数全部同源，教学参数
 *   （params.ts，proposed 提议值）一个数字都不改；
 * - compileProject 用的是沙箱内置资源 ID（假 md5，沙箱宿主内部
 *   映射到内置 SVG）；真实 Scratch GUI 按 assetId 找文件，所以
 *   这里把三个资源 ID 换成 SVG 内容的真实 md5，并把 SVG 文件
 *   本身打进 .sb3。三幅 SVG 是本项目原创素材，与沙箱宿主
 *   （public/scratch-g2-u3-l06-sandbox.html）内置的原文逐字一致，
 *   已核对 md5：backdrop fc098971…、basket 36f33ce9…、fruit 77b6dfc4…。
 *
 * 孩子在 GUI 里打开的就是这份工程：积木可拖拽、改数、连接、
 * 删除；保存/导出走 GUI 与桥接的真实通道，本模块只负责生成
 * 每一关的初始作品。
 */

import JSZip from 'jszip'

import { compileProject, L06_ASSETS } from '../compile'
import {
  L06_LEVELS,
  type LevelId,
  type LevelParams,
} from '../params'
import { EMPTY_PROGRAM, type Program } from '../program'
import { buggyProgram, referenceProgram } from '../reference'

const SVG_BACKDROP =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#bfe0f7"/><circle cx="402" cy="58" r="40" fill="#ffe066" opacity="0.45"/><circle cx="402" cy="58" r="27" fill="#ffd43b"/><g fill="#ffffff"><ellipse cx="96" cy="62" rx="42" ry="17"/><ellipse cx="128" cy="52" rx="30" ry="14"/><ellipse cx="316" cy="96" rx="36" ry="14"/><ellipse cx="342" cy="88" rx="24" ry="11"/></g><path d="M0 262q120-52 240-18t240-6v122H0z" fill="#7cc47f"/><path d="M0 300q140-34 300-12t180-4v76H0z" fill="#4c9a52"/><rect x="52" y="196" width="13" height="42" rx="5" fill="#8a5a2b"/><circle cx="58" cy="178" r="30" fill="#3d9970"/><circle cx="36" cy="192" r="19" fill="#4caf6d"/><circle cx="80" cy="192" r="19" fill="#4caf6d"/><g><circle cx="150" cy="322" r="6" fill="#ff8fab"/><circle cx="168" cy="330" r="5" fill="#ffd43b"/><circle cx="330" cy="318" r="6" fill="#ffd43b"/><circle cx="352" cy="328" r="5" fill="#ff8fab"/></g></svg>'
const SVG_BASKET =
  '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40" viewBox="0 0 80 40"><path d="M2 6h76l-8 30a4 4 0 0 1-4 3H14a4 4 0 0 1-4-3z" fill="#b87a3d" stroke="#7a4a1c" stroke-width="3"/><path d="M14 14h52M18 24h44" stroke="#7a4a1c" stroke-width="2"/></svg>'
const SVG_FRUIT =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><path d="M21 9q1-4 4-6" stroke="#8a5a2b" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M21 8q6-5 10-1-1 6-8 5z" fill="#2f9e44"/><path d="M20 13c-2-3-9-3-12 1-4 5-2 14 3 19 2 2 5 1 9 1s7 1 9-1c5-5 7-14 3-19-3-4-10-4-12-1z" fill="#e5484d"/><ellipse cx="13" cy="21" rx="2.6" ry="4.4" fill="#ffffff" opacity="0.35" transform="rotate(-14 13 21)"/></svg>'

/** 真实 md5 资源表（与沙箱宿主内置 SVG 逐字一致的三个文件）。 */
export const L06_STUDIO_ASSETS = {
  backdrop: {
    md5: 'fc0989711f31eaa12dd6495068d90dae',
    svg: SVG_BACKDROP,
    sandboxId: L06_ASSETS.backdrop,
  },
  basket: {
    md5: '36f33ce91f1c8ec5b861aed126b5e0d9',
    svg: SVG_BASKET,
    sandboxId: L06_ASSETS.basket,
  },
  fruit: {
    md5: '77b6dfc48ea3eab2efad063a6f558688',
    svg: SVG_FRUIT,
    sandboxId: L06_ASSETS.fruit,
  },
} as const

/** 第一关的演示程序（reference.ts：完整的水果接力游戏）。 */
export const L06_DEMO_PROGRAM: Program = referenceProgram(L06_LEVELS.explore)

/** 参考程序（第二关）：与演示程序相同的完整做法。仅供测试与教师演示，不进学生界面。 */
export const L06_REFERENCE_PROGRAM: Program = referenceProgram(L06_LEVELS.solve)

/** 毛病程序（第三关 A）：记分在“如果”外面、且没有“隐藏”。仅供测试与教师演示，第三关 A 的初始作品就是它。 */
export const L06_BUGGY_PROGRAM: Program = buggyProgram(L06_LEVELS.transferFix)

/**
 * 每一关的初始程序（与旧课堂 state.ts 的初始状态一致）：
 * 第一关给演示程序，第三关 A 给毛病程序，其余关从空程序开始自己搭。
 */
export function starterProgramFor(levelId: LevelId): Program {
  if (levelId === 'explore') return L06_DEMO_PROGRAM
  if (levelId === 'transferFix') return L06_BUGGY_PROGRAM
  return EMPTY_PROGRAM
}

/**
 * 生成一关的初始作品工程（project.json 对象）：compileProject 的
 * 结构原样保留，只把三个沙箱资源 ID 换成真实 md5。
 */
export function buildStarterProject(program: Program, level: LevelParams) {
  const project = compileProject(program, level)
  const remap = new Map<string, string>([
    [L06_STUDIO_ASSETS.backdrop.sandboxId, L06_STUDIO_ASSETS.backdrop.md5],
    [L06_STUDIO_ASSETS.basket.sandboxId, L06_STUDIO_ASSETS.basket.md5],
    [L06_STUDIO_ASSETS.fruit.sandboxId, L06_STUDIO_ASSETS.fruit.md5],
  ])
  for (const target of project.targets) {
    for (const costume of target.costumes) {
      const md5 = remap.get(costume.assetId)
      if (md5) {
        costume.assetId = md5
        costume.md5ext = `${md5}.svg`
      }
    }
  }
  return project
}

/** 生成一关的初始作品 .sb3（project.json + 三个 SVG 文件）。 */
export async function buildStarterSb3(
  program: Program,
  level: LevelParams,
): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(buildStarterProject(program, level)))
  for (const asset of Object.values(L06_STUDIO_ASSETS)) {
    zip.file(`${asset.md5}.svg`, asset.svg)
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

/** 按关卡 id 取初始作品 .sb3。 */
export async function buildLevelStarterSb3(
  levelId: LevelId,
): Promise<ArrayBuffer> {
  return buildStarterSb3(starterProgramFor(levelId), L06_LEVELS[levelId])
}
