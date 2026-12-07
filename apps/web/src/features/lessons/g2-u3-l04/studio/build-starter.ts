/**
 * OPS-073：把 L04 的固定模型编译为真实可编辑的 .sb3 初始作品。
 *
 * 做法与 L02（OPS-042）一致，不另起一套：
 * - 工程结构直接用本课既有的 compileProject(program, level)——
 *   opcode、预置下落脚本、坐标与关卡参数全部同源，教学参数
 *   （params.ts，proposed）一个数字都不改；
 * - compileProject 用的是沙箱内置资源 ID（假 md5，沙箱宿主内部
 *   映射到内置 SVG）；真实 Scratch GUI 按 assetId 找文件，所以
 *   这里把四个资源 ID 换成 SVG 内容的真实 md5，并把 SVG 文件
 *   本身打进 .sb3。四幅 SVG 是本项目原创素材，与沙箱宿主
 *   （public/scratch-g2-u3-l04-sandbox.html）内置的原文逐字一致，
 *   已核对 md5：backdrop 29447374…、basket 36f33ce9…、
 *   hitBall 025df36f…、groundBall 3b1abbd9…。
 *
 * 孩子在 GUI 里打开的就是这份工程：积木可拖拽、改数、连接、
 * 删除；保存/导出走 GUI 与桥接的真实通道，本模块只负责生成
 * 每一关的初始作品。
 */

import JSZip from 'jszip'

import { compileProject, L04_ASSETS } from '../compile'
import { L04_DEMO_REPEAT } from '../contract'
import {
  L04_LEVELS,
  type LevelId,
  type LevelParams,
} from '../params'
import { EMPTY_PROGRAM, type Program } from '../program'

const SVG_BACKDROP =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#eaf4ff"/><rect y="330" width="480" height="30" fill="#c9d9a8"/></svg>'
const SVG_BASKET =
  '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40" viewBox="0 0 80 40"><path d="M2 6h76l-8 30a4 4 0 0 1-4 3H14a4 4 0 0 1-4-3z" fill="#b87a3d" stroke="#7a4a1c" stroke-width="3"/><path d="M14 14h52M18 24h44" stroke="#7a4a1c" stroke-width="2"/></svg>'
const SVG_HIT_BALL =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#e0564f" stroke="#9c2f2a" stroke-width="3"/><circle cx="14" cy="13" r="4" fill="#fff" opacity=".6"/></svg>'
const SVG_GROUND_BALL =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#3f7fd6" stroke="#244f8f" stroke-width="3"/><circle cx="14" cy="13" r="4" fill="#fff" opacity=".6"/></svg>'

/** 真实 md5 资源表（与沙箱宿主内置 SVG 逐字一致的四个文件）。 */
export const L04_STUDIO_ASSETS = {
  backdrop: {
    md5: '29447374ee0b56a6392f6c9a603fef83',
    svg: SVG_BACKDROP,
    sandboxId: L04_ASSETS.backdrop,
  },
  basket: {
    md5: '36f33ce91f1c8ec5b861aed126b5e0d9',
    svg: SVG_BASKET,
    sandboxId: L04_ASSETS.basket,
  },
  hitBall: {
    md5: '025df36f25d2758b60efb52e439089ec',
    svg: SVG_HIT_BALL,
    sandboxId: L04_ASSETS.hitBall,
  },
  groundBall: {
    md5: '3b1abbd930ebc6e3dccda89c371e1dfe',
    svg: SVG_GROUND_BALL,
    sandboxId: L04_ASSETS.groundBall,
  },
} as const

/**
 * 第一关的演示程序（与 state.ts 的 DEMO_PROGRAM 同构，故意没有
 * “隐藏”：重复检查 40 次，每次“如果碰到篮子，就把得分加 1”，
 * 红球落在篮子上会被连续加分。只能看不能改的教学设定）。
 */
export const L04_DEMO_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        {
          t: 'repeat',
          times: L04_DEMO_REPEAT,
          body: [{ t: 'iftouch', body: [{ t: 'score', by: 1 }] }],
        },
      ],
    },
  ],
}

/** 参考程序（第二关）：重复 40 次 { 如果碰到篮子 { 得分+1；隐藏 } }。仅供测试与教师演示，不进学生界面。 */
export const L04_REFERENCE_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        {
          t: 'repeat',
          times: 40,
          body: [
            {
              t: 'iftouch',
              body: [{ t: 'score', by: 1 }, { t: 'hide' }],
            },
          ],
        },
      ],
    },
  ],
}

/** 毛病程序（第二关）：没有“如果”，重复 40 次 { 得分+1 } → 两个球都被加分。仅供测试与教师演示。 */
export const L04_BUGGY_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [{ t: 'repeat', times: 40, body: [{ t: 'score', by: 1 }] }],
    },
  ],
}

/** 每一关的初始篮子程序：第一关给演示程序，其余关从空程序开始自己搭（与 state.ts 的初始状态一致）。 */
export function starterProgramFor(levelId: LevelId): Program {
  return levelId === 'explore' ? L04_DEMO_PROGRAM : EMPTY_PROGRAM
}

/**
 * 生成一关的初始作品工程（project.json 对象）：compileProject 的
 * 结构原样保留，只把四个沙箱资源 ID 换成真实 md5。
 */
export function buildStarterProject(program: Program, level: LevelParams) {
  const project = compileProject(program, level)
  const remap = new Map<string, string>([
    [L04_STUDIO_ASSETS.backdrop.sandboxId, L04_STUDIO_ASSETS.backdrop.md5],
    [L04_STUDIO_ASSETS.basket.sandboxId, L04_STUDIO_ASSETS.basket.md5],
    [L04_STUDIO_ASSETS.hitBall.sandboxId, L04_STUDIO_ASSETS.hitBall.md5],
    [
      L04_STUDIO_ASSETS.groundBall.sandboxId,
      L04_STUDIO_ASSETS.groundBall.md5,
    ],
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

/** 生成一关的初始作品 .sb3（project.json + 四个 SVG 文件）。 */
export async function buildStarterSb3(
  program: Program,
  level: LevelParams,
): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(buildStarterProject(program, level)))
  for (const asset of Object.values(L04_STUDIO_ASSETS)) {
    zip.file(`${asset.md5}.svg`, asset.svg)
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

/** 按关卡 id 取初始作品 .sb3。 */
export async function buildLevelStarterSb3(
  levelId: LevelId,
): Promise<ArrayBuffer> {
  return buildStarterSb3(starterProgramFor(levelId), L04_LEVELS[levelId])
}
