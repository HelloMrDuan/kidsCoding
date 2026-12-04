/**
 * OPS-074：把 L05 的固定模型编译为真实可编辑的 .sb3 初始作品。
 *
 * 做法与 L02（OPS-042）一致，不另起一套：
 * - 工程结构直接用本课既有的 compileProject(program)——opcode、
 *   水果得分脚本、变量与广播全部同源，教学参数（params.ts）
 *   一个数字都不改；
 * - 与 L02 不同：L05 的 compileProject 只取 program 一个参数，
 *   关卡只决定初始程序里的起始秒数（setTime 的值），不参与编译，
 *   所以这里的 buildStarterSb3 也不取 level 参数；
 * - compileProject 用的是沙箱内置资源 ID（假 md5，沙箱宿主内部
 *   映射到内置 SVG）；真实 Scratch GUI 按 assetId 找文件，所以
 *   这里把三个资源 ID 换成 SVG 内容的真实 md5，并把 SVG 文件
 *   本身打进 .sb3。三幅 SVG 是本项目原创素材，与沙箱宿主
 *   （public/scratch-g2-u3-l05-sandbox.html）内置的原文逐字一致，
 *   已核对 md5：backdrop fc098971…、student 0fd61ce4…、
 *   fruit 7e0f849b…（核对方法与 L02 同款：对沙箱 SVG 原文算 md5，
 *   L02 三个宣称值用同一方法逐字节复算一致）。
 *
 * 孩子在 GUI 里打开的就是这份工程：积木可拖拽、改数、连接、
 * 删除；保存/导出走 GUI 与桥接的真实通道，本模块只负责生成
 * 每一关的初始作品。
 */

import JSZip from 'jszip'

import { compileProject, L05_ASSETS } from '../compile'
import { L05_DEMO_REPEAT } from '../contract'
import { L05_LEVELS, type LevelId } from '../params'
import {
  EMPTY_PROGRAM,
  validateProgram,
  type Program,
} from '../program'

const SVG_BACKDROP =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#bfe0f7"/><circle cx="402" cy="58" r="40" fill="#ffe066" opacity="0.45"/><circle cx="402" cy="58" r="27" fill="#ffd43b"/><g fill="#ffffff"><ellipse cx="96" cy="62" rx="42" ry="17"/><ellipse cx="128" cy="52" rx="30" ry="14"/><ellipse cx="316" cy="96" rx="36" ry="14"/><ellipse cx="342" cy="88" rx="24" ry="11"/></g><path d="M0 262q120-52 240-18t240-6v122H0z" fill="#7cc47f"/><path d="M0 300q140-34 300-12t180-4v76H0z" fill="#4c9a52"/><rect x="52" y="196" width="13" height="42" rx="5" fill="#8a5a2b"/><circle cx="58" cy="178" r="30" fill="#3d9970"/><circle cx="36" cy="192" r="19" fill="#4caf6d"/><circle cx="80" cy="192" r="19" fill="#4caf6d"/><g><circle cx="150" cy="322" r="6" fill="#ff8fab"/><circle cx="168" cy="330" r="5" fill="#ffd43b"/><circle cx="330" cy="318" r="6" fill="#ffd43b"/><circle cx="352" cy="328" r="5" fill="#ff8fab"/></g></svg>'
const SVG_STUDENT =
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="120" viewBox="0 0 100 120"><path d="M24 40a26 23 0 0 1 52 0z" fill="#2463eb"/><rect x="18" y="38" width="64" height="7" rx="3.5" fill="#1748b5"/><circle cx="26" cy="54" r="5" fill="#ffd9b3"/><circle cx="74" cy="54" r="5" fill="#ffd9b3"/><circle cx="50" cy="54" r="24" fill="#ffd9b3"/><circle cx="41" cy="52" r="3.2" fill="#1f2d3d"/><circle cx="59" cy="52" r="3.2" fill="#1f2d3d"/><ellipse cx="36" cy="62" rx="4.5" ry="2.8" fill="#ff9d9d" opacity="0.65"/><ellipse cx="64" cy="62" rx="4.5" ry="2.8" fill="#ff9d9d" opacity="0.65"/><path d="M41 63q9 8 18 0" stroke="#1f2d3d" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M27 120v-20a23 15 0 0 1 46 0v20z" fill="#ffc53d"/><path d="M42 88h16l-8 9z" fill="#fff"/></svg>'
const SVG_FRUIT =
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><path d="M50 28q3-11 11-15" stroke="#8a5a2b" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M52 22q17-13 27-4-4 15-21 13z" fill="#2f9e44"/><path d="M50 36c-6-8-24-9-32 3C8 51 16 75 28 87c6 6 14 2 22 2s16 4 22-2c12-12 20-36 10-48-8-12-26-11-32-3z" fill="#e5484d"/><ellipse cx="34" cy="56" rx="6.5" ry="11" fill="#ffffff" opacity="0.35" transform="rotate(-14 34 56)"/></svg>'

/** 真实 md5 资源表（与沙箱宿主内置 SVG 原文逐字一致的三个文件）。 */
export const L05_STUDIO_ASSETS = {
  backdrop: {
    md5: 'fc0989711f31eaa12dd6495068d90dae',
    svg: SVG_BACKDROP,
    sandboxId: L05_ASSETS.backdrop,
  },
  student: {
    md5: '0fd61ce4f56b63ee8643b9f6cba9b875',
    svg: SVG_STUDENT,
    sandboxId: L05_ASSETS.student,
  },
  fruit: {
    md5: '7e0f849b9db116381ee60894f75de140',
    svg: SVG_FRUIT,
    sandboxId: L05_ASSETS.fruit,
  },
} as const

/** 第一关的演示程序（与 state.ts 的 DEMO_PROGRAM 同形：设为 10，固定重复 15 次，每次等 1 秒、减 1，最后广播；故意没有判断，timeLeft 会数成 -5）。 */
export const L05_DEMO_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        { t: 'setTime', value: L05_LEVELS.explore.startSeconds },
        {
          t: 'repeat',
          times: L05_DEMO_REPEAT,
          body: [
            { t: 'wait', secs: 1 },
            { t: 'decrease', by: 1 },
          ],
        },
        { t: 'broadcast' },
      ],
    },
  ],
}

/** 参考程序（第二关）：设为 10；重复执行直到 timeLeft < 1 { 等 1 秒；减 1 }；广播。仅供测试与教师演示，不进学生界面。 */
export const L05_REFERENCE_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        { t: 'setTime', value: L05_LEVELS.solve.startSeconds },
        {
          t: 'untilZero',
          body: [
            { t: 'wait', secs: 1 },
            { t: 'decrease', by: 1 },
          ],
        },
        { t: 'broadcast' },
      ],
    },
  ],
}

/** 毛病程序（第二关）：固定重复 15 次，没有判断，timeLeft 会数成 -5。仅供测试与教师演示。 */
export const L05_BUGGY_PROGRAM: Program = {
  scripts: [
    {
      hat: 'flag',
      body: [
        { t: 'setTime', value: L05_LEVELS.solve.startSeconds },
        {
          t: 'repeat',
          times: 15,
          body: [
            { t: 'wait', secs: 1 },
            { t: 'decrease', by: 1 },
          ],
        },
        { t: 'broadcast' },
      ],
    },
  ],
}

/** 每一关的初始程序：第一关给演示程序，其余关从空程序开始自己搭（与 state.ts 的初始状态一致）。 */
export function starterProgramFor(levelId: LevelId): Program {
  return levelId === 'explore' ? L05_DEMO_PROGRAM : EMPTY_PROGRAM
}

type ProjectWithCostumes = {
  targets: Array<{
    isStage: boolean
    name: string
    blocks: Record<string, Record<string, unknown>>
    costumes: Array<{
      assetId: string
      name: string
      md5ext: string
      dataFormat: string
      rotationCenterX: number
      rotationCenterY: number
    }>
  }>
}

/** buildStarterProject 返回的工程结构（compileProject 的原样 + 真实 md5）。 */
export type StarterProject = ProjectWithCostumes

/**
 * 生成一关的初始作品工程（project.json 对象）：compileProject 的
 * 结构原样保留，只把三个沙箱资源 ID 换成真实 md5。程序不合法时
 * 抛错（L05 的 compileProject 本身不校验，这里补上，与 L02 的
 * compileProject 抛错口径一致）：不合法的程序绝不送进 VM。
 */
export function buildStarterProject(program: Program) {
  const problems = validateProgram(program)
  if (problems.length > 0) {
    throw new Error(`程序不合法：${problems.join('；')}`)
  }
  const project = compileProject(program) as unknown as ProjectWithCostumes
  const remap = new Map<string, string>([
    [L05_STUDIO_ASSETS.backdrop.sandboxId, L05_STUDIO_ASSETS.backdrop.md5],
    [L05_STUDIO_ASSETS.student.sandboxId, L05_STUDIO_ASSETS.student.md5],
    [L05_STUDIO_ASSETS.fruit.sandboxId, L05_STUDIO_ASSETS.fruit.md5],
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
export async function buildStarterSb3(program: Program): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(buildStarterProject(program)))
  for (const asset of Object.values(L05_STUDIO_ASSETS)) {
    zip.file(`${asset.md5}.svg`, asset.svg)
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

/** 按关卡 id 取初始作品 .sb3。 */
export async function buildLevelStarterSb3(
  levelId: LevelId,
): Promise<ArrayBuffer> {
  return buildStarterSb3(starterProgramFor(levelId))
}
