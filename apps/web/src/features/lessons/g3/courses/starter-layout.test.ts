/**
 * G3-U1 初始工程脚本纵向不重叠（第二批，RELEASE-105）。
 *
 * 2026-12-03 只读核查：L01 画笔自定义积木定义、L04 主角两段脚本、L05 敌机克隆脚本、
 * L06 飞船/敌机/光弹各一段脚本仍与前一段脚本纵向重叠。生成器与已提交 .sb3 同步错开。
 * L01 画笔工程无生成器（复用 PR #260 已提交的同项目原创工程），只改已提交 .sb3。
 * U1-L04 (300,260) 约 2px 临界未改，待 GUI 目视确认。
 */
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { buildUnit1Project } from '../../../../../scripts/g3/courses.mjs'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProject = { targets: Array<Record<string, any>> }
type XY = [number, number]

async function starterBytes(name: string): Promise<ArrayBuffer> {
  const data = await readFile(`public/scratch-samples/${name}-golden-starter.sb3`)
  return new Uint8Array(data).buffer
}

function specScripts(lesson: string): Record<string, XY[]> {
  const spec = buildUnit1Project(lesson, { solution: false }) as unknown as {
    sprites: { name: string; scripts: { x: number; y: number }[] }[]
  }
  const out: Record<string, XY[]> = {}
  for (const sprite of spec.sprites) {
    out[sprite.name] = sprite.scripts
      .map((script) => [script.x, script.y] as XY)
      .sort((a, b) => a[1] - b[1] || a[0] - b[0])
  }
  return out
}

async function sb3Scripts(name: string): Promise<Record<string, XY[]>> {
  const zip = await JSZip.loadAsync(await starterBytes(name))
  const project = JSON.parse(await zip.file('project.json')!.async('string')) as AnyProject
  const out: Record<string, XY[]> = {}
  for (const target of project.targets) {
    const blocks = target.blocks as Record<string, { topLevel?: boolean; x?: number; y?: number }>
    out[target.name as string] = Object.values(blocks)
      .filter((block) => block.topLevel)
      .map((block) => [block.x as number, block.y as number] as XY)
      .sort((a, b) => a[1] - b[1] || a[0] - b[0])
  }
  return out
}

describe('G3-U1 初始工程脚本纵向不重叠（第二批）', () => {
  it('L01 画笔自定义积木定义在已提交 .sb3 里下移到 y 480', async () => {
    const scripts = (await sb3Scripts('g3-u1-l01'))['画笔']
    expect(scripts).toEqual([[40, 40], [260, 280], [40, 480]])
    const column = scripts.filter(([x]) => x === 40).map(([, y]) => y)
    expect(column).toEqual([40, 480])
    expect(column[1] - column[0]).toBeGreaterThanOrEqual(150)
  })

  it('L04 主角脚本在生成器与已提交 .sb3 里一致且错开，(300,260) 临界未动', async () => {
    const expected: XY[] = [[30, 30], [300, 30], [30, 260], [300, 260], [30, 490]]
    expect(specScripts('G3-U1-L04')['主角']).toEqual(expected)
    expect((await sb3Scripts('g3-u1-l04'))['主角']).toEqual(expected)
    const column = expected.filter(([x]) => x === 30).map(([, y]) => y)
    expect(column).toEqual([30, 260, 490])
    expect(column[1] - column[0]).toBeGreaterThanOrEqual(150)
    expect(column[2] - column[1]).toBeGreaterThanOrEqual(150)
  })

  it('L05 敌机克隆脚本在生成器与已提交 .sb3 里一致且错开', async () => {
    const expected: XY[] = [[40, 40], [40, 380]]
    expect(specScripts('G3-U1-L05')['敌机']).toEqual(expected)
    expect((await sb3Scripts('g3-u1-l05'))['敌机']).toEqual(expected)
    expect(expected[1][1] - expected[0][1]).toBeGreaterThanOrEqual(150)
  })

  it('L06 飞船、敌机、光弹脚本在生成器与已提交 .sb3 里一致且错开', async () => {
    const gen = specScripts('G3-U1-L06')
    const sb3 = await sb3Scripts('g3-u1-l06')
    expect(gen['飞船']).toEqual([[30, 30], [30, 300], [330, 520], [30, 800]])
    expect(sb3['飞船']).toEqual([[30, 30], [30, 300], [330, 520], [30, 800]])
    expect(gen['敌机']).toEqual([[40, 30], [40, 150], [40, 330], [40, 720]])
    expect(sb3['敌机']).toEqual([[40, 30], [40, 150], [40, 330], [40, 720]])
    expect(gen['光弹']).toEqual([[40, 30], [40, 180], [40, 460]])
    expect(sb3['光弹']).toEqual([[40, 30], [40, 180], [40, 460]])
    // 修复的间距：飞船 270/500，敌机 180/390，光弹 150/280。
    // 敌机前两段 (30→150) 间距 120：首段只有绿旗加隐藏两块积木约占 64px，
    // 第二段起点仍有约 56px 间隙，不重叠，故只按精确坐标断言，不按 150 要求。
    const shipCol = gen['飞船'].filter(([x]) => x === 30).map(([, y]) => y)
    expect(shipCol).toEqual([30, 300, 800])
    expect(shipCol[1] - shipCol[0]).toBeGreaterThanOrEqual(150)
    expect(shipCol[2] - shipCol[1]).toBeGreaterThanOrEqual(150)
    const enemyYs = gen['敌机'].map(([, y]) => y)
    expect(enemyYs).toEqual([30, 150, 330, 720])
    expect(enemyYs[2] - enemyYs[1]).toBeGreaterThanOrEqual(150)
    expect(enemyYs[3] - enemyYs[2]).toBeGreaterThanOrEqual(150)
    const boltYs = gen['光弹'].map(([, y]) => y)
    expect(boltYs).toEqual([30, 180, 460])
    expect(boltYs[1] - boltYs[0]).toBeGreaterThanOrEqual(150)
    expect(boltYs[2] - boltYs[1]).toBeGreaterThanOrEqual(150)
  })
})
