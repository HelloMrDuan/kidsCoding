/**
 * OPS-072：把 L03 的固定模型编译为真实可编辑的 .sb3 初始作品。
 *
 * 做法与 L02（OPS-042）完全一致，不另起一套：
 * - 工程结构直接用本课既有的 compileProject(program, level)——
 *   opcode、预置礼物脚本、坐标与关卡参数全部同源，教学参数
 *   （params.ts，pilot-approved）一个数字都不改；
 * - compileProject 用的是沙箱内置资源 ID（假 md5，沙箱宿主内部
 *   映射到内置 SVG）；真实 Scratch GUI 按 assetId 找文件，所以
 *   这里把两个资源 ID 换成 SVG 内容的真实 md5，并把 SVG 文件
 *   本身打进 .sb3。两幅 SVG 是本项目原创素材，与沙箱宿主
 *   （public/scratch-g2-u3-l03-sandbox.html）内置的原文逐字一致，
 *   已核对 md5：backdrop 9211560c…、gift fa62dda4…。
 *
 * 孩子在 GUI 里打开的就是这份工程：积木可拖拽、改数、连接、
 * 删除；保存/导出走 GUI 与桥接的真实通道，本模块只负责生成
 * 每一关的初始作品。
 */

import JSZip from 'jszip'

import { compileProject, L03_ASSETS } from '../compile'
import { L03_DEMO_FROM, L03_DEMO_REPEAT, L03_DEMO_TO } from '../contract'
import {
  L03_LEVELS,
  type LevelId,
  type LevelParams,
} from '../params'
import { EMPTY_PROGRAM, type Program } from '../program'

const SVG_BACKDROP =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#fff4e0"/><rect y="250" width="480" height="110" fill="#f2d9a8"/><circle cx="420" cy="50" r="26" fill="#ffd95a"/></svg>'
const SVG_GIFT =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect x="5" y="14" width="30" height="22" rx="3" fill="#e0564f" stroke="#9c2f2a" stroke-width="2"/><rect x="18" y="14" width="4" height="22" fill="#ffd95a"/><rect x="5" y="22" width="30" height="4" fill="#ffd95a"/><path d="M20 14c-6-8-12-2-8 1M20 14c6-8 12-2 8 1" fill="none" stroke="#9c2f2a" stroke-width="2"/></svg>'

/** 真实 md5 资源表（与沙箱宿主内置的两幅 SVG 逐字一致）。 */
export const L03_STUDIO_ASSETS = {
  backdrop: {
    md5: '9211560c23ba387d6b4fec1d96fda899',
    svg: SVG_BACKDROP,
    sandboxId: L03_ASSETS.backdrop,
  },
  gift: {
    md5: 'fa62dda4e8a2b00a89c5362957346ee9',
    svg: SVG_GIFT,
    sandboxId: L03_ASSETS.gift,
  },
} as const

/**
 * 第一关的演示程序（contract.ts：重复 10 次，每次把礼物的 x 设为
 * “在 -300 到 300 之间取随机数”，故意用过宽的上下界）。
 */
export const L03_DEMO_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        {
          t: 'repeat',
          times: L03_DEMO_REPEAT,
          body: [{ t: 'randomx', from: L03_DEMO_FROM, to: L03_DEMO_TO }],
        },
      ],
    },
  ],
}

/** 参考程序（第二关）：重复 10 次，取随机数 -180～180。仅供测试与教师演示，不进学生界面。 */
export const L03_REFERENCE_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        {
          t: 'repeat',
          times: 10,
          body: [{ t: 'randomx', from: -180, to: 180 }],
        },
      ],
    },
  ],
}

/** 毛病程序（第二关）：上下界 -200～200，超出了本关要求的范围。仅供测试与教师演示。 */
export const L03_BUGGY_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        {
          t: 'repeat',
          times: 10,
          body: [{ t: 'randomx', from: -200, to: 200 }],
        },
      ],
    },
  ],
}

/** 每一关的初始礼物程序：第一关给演示程序，其余关从空程序开始自己搭（与 state.ts 的初始状态一致）。 */
export function starterProgramFor(levelId: LevelId): Program {
  return levelId === 'explore' ? L03_DEMO_PROGRAM : EMPTY_PROGRAM
}

/**
 * 生成一关的初始作品工程（project.json 对象）：compileProject 的
 * 结构原样保留，只把两个沙箱资源 ID 换成真实 md5。
 */
export function buildStarterProject(program: Program, level: LevelParams) {
  const project = compileProject(program, level)
  const remap = new Map<string, string>([
    [L03_STUDIO_ASSETS.backdrop.sandboxId, L03_STUDIO_ASSETS.backdrop.md5],
    [L03_STUDIO_ASSETS.gift.sandboxId, L03_STUDIO_ASSETS.gift.md5],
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

/** 生成一关的初始作品 .sb3（project.json + 两个 SVG 文件）。 */
export async function buildStarterSb3(
  program: Program,
  level: LevelParams,
): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(buildStarterProject(program, level)))
  for (const asset of Object.values(L03_STUDIO_ASSETS)) {
    zip.file(`${asset.md5}.svg`, asset.svg)
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

/** 按关卡 id 取初始作品 .sb3。 */
export async function buildLevelStarterSb3(
  levelId: LevelId,
): Promise<ArrayBuffer> {
  return buildStarterSb3(starterProgramFor(levelId), L03_LEVELS[levelId])
}
