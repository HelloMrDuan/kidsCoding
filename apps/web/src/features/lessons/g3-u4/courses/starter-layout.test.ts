/**
 * G3-U4 初始工程脚本纵向不重叠（第二批）与检查提示按关卡区分（RELEASE-105）。
 *
 * 2026-12-03 只读核查：除 L01（#619 已修）外，L02 解法脚本、L04 按键 1/3 脚本、
 * L06 彩带克隆脚本仍与前一段脚本纵向重叠。生成器与已提交 .sb3 须同步错开；
 * 六课检查提示文案须按关卡区分（判定标准不动）。
 */
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { buildSb3 } from '../../../../../scripts/g3u4/project.mjs'
import { buildUnit4Project } from '../../../../../scripts/g3u4/courses-u4.mjs'
import { judge as judgeL01 } from './l01-idea-spin'
import { judge as judgeL02 } from './l02-world-stage'
import { judge as judgeL03 } from './l03-playtest'
import { judge as judgeL04 } from './l04-feedback'
import { judge as judgeL05 } from './l05-difficulty'
import { judge as judgeL06 } from './l06-launch'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProject = { targets: Array<Record<string, any>> }
type XY = [number, number]

async function starterBytes(name: string): Promise<ArrayBuffer> {
  const data = await readFile(`public/scratch-samples/${name}-golden-starter.sb3`)
  return new Uint8Array(data).buffer
}

async function solution(lesson: string, step = 99) {
  return buildSb3(buildUnit4Project(lesson, { solution: true, step }))
}

function specScripts(lesson: string, options: Record<string, unknown> = {}): Record<string, XY[]> {
  const spec = buildUnit4Project(lesson, options) as unknown as {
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

describe('G3-U4 初始工程脚本纵向不重叠（第二批）', () => {
  it('L02 解法脚本在生成器里与绿旗脚本错开', () => {
    const scripts = specScripts('G3-U4-L02', { solution: true, step: 2 })['主角']
    expect(scripts).toEqual([[20, 20], [20, 220]])
    expect(scripts[1][1] - scripts[0][1]).toBeGreaterThanOrEqual(150)
  })

  it('L04 按键脚本在生成器与已提交 .sb3 里一致且错开', async () => {
    const expected: XY[] = [[20, 20], [240, 130], [20, 220], [20, 370]]
    expect(specScripts('G3-U4-L04')['测试员']).toEqual(expected)
    expect((await sb3Scripts('g3-u4-l04'))['测试员']).toEqual(expected)
    const column = expected.filter(([x]) => x === 20).map(([, y]) => y)
    expect(column).toEqual([20, 220, 370])
    expect(column[1] - column[0]).toBeGreaterThanOrEqual(150)
    expect(column[2] - column[1]).toBeGreaterThanOrEqual(150)
  })

  it('L06 彩带克隆脚本在生成器与已提交 .sb3 里一致且错开', async () => {
    const expected: XY[] = [[20, 20], [20, 220]]
    expect(specScripts('G3-U4-L06')['彩带']).toEqual(expected)
    expect((await sb3Scripts('g3-u4-l06'))['彩带']).toEqual(expected)
    expect(expected[1][1] - expected[0][1]).toBeGreaterThanOrEqual(150)
  })
})

describe('G3-U4 检查提示按关卡区分', () => {
  const cases = [
    {
      id: 'G3-U4-L01', judge: judgeL01, starter: 'g3-u4-l01',
      lines: [
        '点子转盘还没转全：先修随机范围。',
        '点子转盘还没转全：先修随机范围，再补抽取记录。',
        '点子转盘还没转全：先修随机范围，再补抽取记录和理由。',
      ],
      absent: [['抽取记录', '理由'], ['理由'], []] as string[][],
    },
    {
      id: 'G3-U4-L02', judge: judgeL02, starter: 'g3-u4-l02',
      lines: [
        '角色和世界还没搭好：先换森林舞台和探险装。',
        '角色和世界还没搭好：先换森林舞台和探险装，再调站位。',
        '角色和世界还没搭好：先换森林舞台和探险装，再调站位和走动。',
      ],
      absent: [['站位', '走动'], ['走动'], []] as string[][],
    },
    {
      id: 'G3-U4-L03', judge: judgeL03, starter: 'g3-u4-l03',
      lines: [
        '试玩版还没通关：先修通关条件。',
        '试玩版还没通关：先修通关条件，再补收集记录。',
        '试玩版还没通关：先修通关条件，再补收集记录和通关播报。',
      ],
      absent: [['收集记录', '通关播报'], ['通关播报'], []] as string[][],
    },
    {
      id: 'G3-U4-L04', judge: judgeL04, starter: 'g3-u4-l04',
      lines: [
        '反馈墙还没收齐：先把第三位测试员的编号改对。',
        '反馈墙还没收齐：先把第三位测试员的编号改对，再补去重。',
        '反馈墙还没收齐：先把第三位测试员的编号改对，再补去重和总结。',
      ],
      absent: [['去重', '总结'], ['总结'], []] as string[][],
    },
    {
      id: 'G3-U4-L05', judge: judgeL05, starter: 'g3-u4-l05',
      lines: [
        '难度曲线还没做出来：先让速度跟着分数变快。',
        '难度曲线还没做出来：先让速度跟着分数变快，再补表现。',
        '难度曲线还没做出来：先让速度跟着分数变快，再补表现和上限。',
      ],
      absent: [['表现', '上限'], ['上限'], []] as string[][],
    },
    {
      id: 'G3-U4-L06', judge: judgeL06, starter: 'g3-u4-l06',
      lines: [
        '发布会还没准备好：先给游戏起名。',
        '发布会还没准备好：先给游戏起名，再补类型和目标。',
        '发布会还没准备好：先给游戏起名，再补类型、目标和谢幕。',
      ],
      absent: [['类型', '目标', '谢幕'], ['谢幕'], []] as string[][],
    },
  ]

  for (const { id, judge, starter, lines, absent } of cases) {
    it(`${id} 三关失败提示只提当前关及之前关的任务`, { timeout: 60_000 }, async () => {
      const first = await judge(await starterBytes(starter), 0)
      expect(first.passed, first.detail).toBe(false)
      expect(first.detail.startsWith(lines[0]), first.detail).toBe(true)
      for (const word of absent[0]) expect(first.detail).not.toContain(word)
      const second = await judge(await solution(id, 0), 1)
      expect(second.passed, second.detail).toBe(false)
      expect(second.detail.startsWith(lines[1]), second.detail).toBe(true)
      for (const word of absent[1]) expect(second.detail).not.toContain(word)
      const third = await judge(await solution(id, 1), 2)
      expect(third.passed, third.detail).toBe(false)
      expect(third.detail.startsWith(lines[2]), third.detail).toBe(true)
    })
  }
})
