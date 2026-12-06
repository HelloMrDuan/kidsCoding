/**
 * OPS-072 build-starter 测试：生成的 .sb3 能被 parseSb3 解析，
 * 含“礼物”角色与真实 md5 资源，各关参数与 params.ts 一致。
 *
 * md5 是沙箱宿主（public/scratch-g2-u3-l03-sandbox.html）内置
 * 两幅原创 SVG 内容的真实 md5（不是沙箱假 ID）：backdrop
 * 9211560c…、gift fa62dda4…；zip 里的 SVG 文件内容与
 * L03_STUDIO_ASSETS 的原文逐字一致。
 */
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { parseSb3 } from '@/features/lessons/dance-show/evaluate-project'

import { GIFT_NAME } from '../compile'
import { L03_LEVEL_ORDER, L03_LEVELS, type LevelId } from '../params'
import {
  buildLevelStarterSb3,
  buildStarterProject,
  L03_BUGGY_PROGRAM,
  L03_DEMO_PROGRAM,
  L03_REFERENCE_PROGRAM,
  L03_STUDIO_ASSETS,
  starterProgramFor,
} from './build-starter'

function randomBounds(project: ReturnType<typeof buildStarterProject>) {
  const gift = project.targets.find((t) => t.name === GIFT_NAME)
  const blocks = Object.values(gift?.blocks ?? {}) as Array<{
    opcode: string
    inputs: Record<string, unknown>
  }>
  return blocks
    .filter((b) => b.opcode === 'operator_random')
    .map((b) => {
      const from = b.inputs.FROM as [number, [number, string]]
      const to = b.inputs.TO as [number, [number, string]]
      return { from: Number(from[1][1]), to: Number(to[1][1]) }
    })
}

/** parseSb3 返回的 ScratchProject 类型只声明了名字；造型资源与坐标用原始结构读。 */
type RawTarget = {
  isStage: boolean
  name: string
  costumes: { name: string; assetId: string; md5ext: string }[]
  blocks?: Record<string, unknown>
  x?: number
  y?: number
}

describe('OPS-072 build-starter', () => {
  it('四关的关卡 id 与 params.ts 的顺序一致', () => {
    expect(L03_LEVEL_ORDER).toEqual([
      'explore',
      'solve',
      'transferRight',
      'transferMiddle',
    ])
    for (const id of L03_LEVEL_ORDER) {
      expect(L03_LEVELS[id].id).toBe(id)
    }
  })

  it.each(L03_LEVEL_ORDER)(
    'starter .sb3（%s）能被 parseSb3 解析：恰好 1 个舞台 + 礼物，造型是真实 md5 资源',
    async (levelId: LevelId) => {
      const sb3 = await buildLevelStarterSb3(levelId)
      const project = await parseSb3(sb3)
      expect(project.targets).toHaveLength(2)
      const [stage, gift] = (
        project as unknown as { targets: RawTarget[] }
      ).targets
      expect(stage.isStage).toBe(true)
      expect(stage.name).toBe('Stage')
      expect(stage.costumes).toHaveLength(1)
      expect(stage.costumes[0].assetId).toBe(
        L03_STUDIO_ASSETS.backdrop.md5,
      )
      expect(stage.costumes[0].md5ext).toBe(
        `${L03_STUDIO_ASSETS.backdrop.md5}.svg`,
      )
      expect(gift.isStage).toBe(false)
      expect(gift.name).toBe(GIFT_NAME)
      expect(gift.costumes).toHaveLength(1)
      expect(gift.costumes[0].assetId).toBe(L03_STUDIO_ASSETS.gift.md5)
      expect(gift.costumes[0].md5ext).toBe(
        `${L03_STUDIO_ASSETS.gift.md5}.svg`,
      )
      // 礼物起点：x=0，y=giftY（params.ts）。
      expect(gift.x).toBe(0)
      expect(gift.y).toBe(0)

      // zip 里确有这两个真实 SVG 文件，内容与原文逐字一致。
      const zip = await JSZip.loadAsync(sb3)
      for (const asset of Object.values(L03_STUDIO_ASSETS)) {
        const file = zip.file(`${asset.md5}.svg`)
        expect(file).not.toBeNull()
        expect(await file!.async('string')).toBe(asset.svg)
      }
      // 沙箱假 ID 不应出现在真实 .sb3 里。
      expect(JSON.stringify(project)).not.toContain(
        L03_STUDIO_ASSETS.backdrop.sandboxId,
      )
      expect(JSON.stringify(project)).not.toContain(
        L03_STUDIO_ASSETS.gift.sandboxId,
      )
    },
  )

  it('第一关给演示程序：重复 10 次，取随机数 -300～300；其余关从空程序开始', () => {
    expect(starterProgramFor('explore')).toEqual(L03_DEMO_PROGRAM)
    expect(randomBounds(buildStarterProject(L03_DEMO_PROGRAM, L03_LEVELS.explore))).toEqual([
      { from: -300, to: 300 },
    ])
    for (const id of ['solve', 'transferRight', 'transferMiddle'] as LevelId[]) {
      expect(starterProgramFor(id)).toEqual({ scripts: [] })
      const project = buildStarterProject(starterProgramFor(id), L03_LEVELS[id])
      const gift = project.targets.find((t) => t.name === GIFT_NAME)
      expect(gift?.blocks).toEqual({})
      expect(randomBounds(project)).toEqual([])
    }
  })

  it('参考程序与毛病程序的上下界与 params.ts 的各关要求一致', () => {
    expect(
      randomBounds(
        buildStarterProject(L03_REFERENCE_PROGRAM, L03_LEVELS.solve),
      ),
    ).toEqual([{ from: -180, to: 180 }])
    expect(
      randomBounds(
        buildStarterProject(L03_BUGGY_PROGRAM, L03_LEVELS.solve),
      ),
    ).toEqual([{ from: -200, to: 200 }])
    expect(L03_LEVELS.solve.allowedMin).toBe(-180)
    expect(L03_LEVELS.solve.allowedMax).toBe(180)
    expect(L03_LEVELS.transferRight.allowedMin).toBe(0)
    expect(L03_LEVELS.transferRight.allowedMax).toBe(180)
    expect(L03_LEVELS.transferMiddle.allowedMin).toBe(-60)
    expect(L03_LEVELS.transferMiddle.allowedMax).toBe(60)
  })
})
