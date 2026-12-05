/**
 * G3-U2 初始工程脚本纵向不重叠（第二批，RELEASE-105）。
 *
 * 2026-12-03 只读核查：L01 路牌两段脚本、L05 勇者三段脚本、L06 勇者两段脚本仍与前一段
 * 脚本纵向重叠。生成器与已提交 .sb3 同步错开。
 * 勇者移动脚本是 L01/L03/L04/L05/L06 共用的 heroMoveScripts()[1]（y 160），
 * L01/L03/L04 该处无重叠，故不在共享函数里改，只在 L05/L06 各自覆盖 y。
 */
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { buildUnit2Project } from '../../../../../scripts/g3u2/courses-u2.mjs'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProject = { targets: Array<Record<string, any>> }
type XY = [number, number]

async function starterBytes(name: string): Promise<ArrayBuffer> {
  const data = await readFile(`public/scratch-samples/${name}-golden-starter.sb3`)
  return new Uint8Array(data).buffer
}

function specScripts(lesson: string): Record<string, XY[]> {
  const spec = buildUnit2Project(lesson, { solution: false }) as unknown as {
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

describe('G3-U2 初始工程脚本纵向不重叠（第二批）', () => {
  it('L01 路牌脚本在生成器与已提交 .sb3 里一致且错开', async () => {
    const expected: XY[] = [[20, 20], [20, 180], [20, 330]]
    expect(specScripts('G3-U2-L01')['路牌']).toEqual(expected)
    expect((await sb3Scripts('g3-u2-l01'))['路牌']).toEqual(expected)
    expect(expected[1][1] - expected[0][1]).toBeGreaterThanOrEqual(150)
    expect(expected[2][1] - expected[1][1]).toBeGreaterThanOrEqual(150)
  })

  it('L05 勇者脚本在生成器与已提交 .sb3 里一致且错开', async () => {
    const expected: XY[] = [[20, 20], [620, 20], [420, 140], [20, 250], [420, 370], [20, 780]]
    expect(specScripts('G3-U2-L05')['勇者']).toEqual(expected)
    expect((await sb3Scripts('g3-u2-l05'))['勇者']).toEqual(expected)
    const col20 = expected.filter(([x]) => x === 20).map(([, y]) => y)
    expect(col20).toEqual([20, 250, 780])
    expect(col20[1] - col20[0]).toBeGreaterThanOrEqual(150)
    expect(col20[2] - col20[1]).toBeGreaterThanOrEqual(150)
    const col420 = expected.filter(([x]) => x === 420).map(([, y]) => y)
    expect(col420).toEqual([140, 370])
    expect(col420[1] - col420[0]).toBeGreaterThanOrEqual(150)
  })

  it('L06 勇者脚本在生成器与已提交 .sb3 里一致且错开', async () => {
    const expected: XY[] = [[20, 20], [420, 20], [820, 20], [620, 200], [20, 220], [420, 280]]
    expect(specScripts('G3-U2-L06')['勇者']).toEqual(expected)
    expect((await sb3Scripts('g3-u2-l06'))['勇者']).toEqual(expected)
    const col20 = expected.filter(([x]) => x === 20).map(([, y]) => y)
    expect(col20).toEqual([20, 220])
    expect(col20[1] - col20[0]).toBeGreaterThanOrEqual(150)
    const col420 = expected.filter(([x]) => x === 420).map(([, y]) => y)
    expect(col420).toEqual([20, 280])
    expect(col420[1] - col420[0]).toBeGreaterThanOrEqual(150)
  })
})
