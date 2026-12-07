/**
 * OPS-074 build-starter 测试：生成的 .sb3 能被 parseSb3 解析，
 * 含 L05 角色名与真实 md5 资源，各关初始程序与 params.ts 一致。
 *
 * md5 期望值来自沙箱宿主 SVG 原文的实测（核对方法与 L02 同款，
 * L02 三个宣称值用同一方法逐字节复算一致）。
 */

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { parseSb3 } from '@/features/lessons/dance-show/evaluate-project'
import { L05_LEVELS, type LevelId } from '../params'
import type { Program } from '../program'
import {
  buildLevelStarterSb3,
  buildStarterProject,
  buildStarterSb3,
  L05_STUDIO_ASSETS,
  starterProgramFor,
} from './build-starter'

const EXPECTED_NAMES = ['Stage', '学生', '水果']

async function parseStarter(levelId: LevelId) {
  const sb3 = await buildLevelStarterSb3(levelId)
  const project = await parseSb3(sb3)
  // parseSb3 的 ScratchProject 把 costumes 收窄为 { name }，这里按
  // project.json 的真实结构展开（与 g2-u3-l05.test.ts 同款 cast）。
  const full = project as unknown as {
    targets: Array<{
      isStage: boolean
      name: string
      costumes: Array<{
        assetId: string
        md5ext: string
        dataFormat: string
      }>
    }>
  }
  return { sb3, project, full }
}

describe('OPS-074 build-starter（真实 .sb3）', () => {
  it.each(['explore', 'solve', 'transferShort'] as const)(
    '%s 关：恰好 1 个舞台，角色名与 compileProject 一致，造型是真实 md5 资源',
    async (levelId) => {
      const { sb3, project, full } = await parseStarter(levelId)
      expect(project.targets.map((t) => t.name)).toEqual(EXPECTED_NAMES)
      expect(project.targets.filter((t) => t.isStage).length).toBe(1)
      for (const target of full.targets) {
        expect(target.costumes).toHaveLength(1)
        const costume = target.costumes[0]
        expect(Object.values(L05_STUDIO_ASSETS).map((a) => a.md5)).toContain(
          costume.assetId,
        )
        expect(costume.md5ext).toBe(`${costume.assetId}.svg`)
        expect(costume.dataFormat).toBe('svg')
      }
      const zip = await JSZip.loadAsync(sb3)
      expect(Object.keys(zip.files).sort()).toEqual(
        [
          'project.json',
          ...Object.values(L05_STUDIO_ASSETS).map((a) => `${a.md5}.svg`),
        ].sort(),
      )
      for (const asset of Object.values(L05_STUDIO_ASSETS)) {
        expect(await zip.file(`${asset.md5}.svg`)!.async('string')).toBe(
          asset.svg,
        )
      }
    },
  )

  it('explore 关：演示程序设为 10、固定重复 15 次、最后广播，与 params/contract 一致', () => {
    const project = buildStarterProject(starterProgramFor('explore'))
    const student = project.targets.find((t) => t.name === '学生')
    expect(student).toBeDefined()
    const blocks = Object.values(student!.blocks)
    const setTime = blocks.find((b) => b.opcode === 'data_setvariableto')
    expect(setTime).toBeDefined()
    expect(
      (setTime!.inputs as Record<string, unknown>).VALUE,
    ).toEqual([1, [4, String(L05_LEVELS.explore.startSeconds)]])
    const repeat = blocks.find((b) => b.opcode === 'control_repeat')
    expect(repeat).toBeDefined()
    expect((repeat!.inputs as Record<string, unknown>).TIMES).toEqual([
      1,
      [4, '15'],
    ])
    expect(
      blocks.some((b) => b.opcode === 'event_broadcast'),
    ).toBe(true)
    // 演示程序里没有“重复执行直到”（没有判断），这正是第一关要观察的毛病。
    expect(
      blocks.some((b) => b.opcode === 'control_repeat_until'),
    ).toBe(false)
  })

  it('solve / transferShort 关：初始作品里学生没有任何脚本，从空程序开始自己搭', () => {
    for (const levelId of ['solve', 'transferShort'] as const) {
      const project = buildStarterProject(starterProgramFor(levelId))
      const student = project.targets.find((t) => t.name === '学生')
      expect(Object.keys(student!.blocks)).toHaveLength(0)
      // 水果得分脚本是课程自带的，每关都在。
      const fruit = project.targets.find((t) => t.name === '水果')
      expect(
        Object.values(fruit!.blocks).some(
          (b) => b.opcode === 'control_forever',
        ),
      ).toBe(true)
    }
  })

  it('真实 md5 与沙箱 SVG 原文一致（写死期望值，防 SVG 被悄悄改掉）', () => {
    expect(L05_STUDIO_ASSETS.backdrop.md5).toBe(
      'fc0989711f31eaa12dd6495068d90dae',
    )
    expect(L05_STUDIO_ASSETS.student.md5).toBe(
      '0fd61ce4f56b63ee8643b9f6cba9b875',
    )
    expect(L05_STUDIO_ASSETS.fruit.md5).toBe(
      '7e0f849b9db116381ee60894f75de140',
    )
  })

  it('不合法的程序抛错，绝不生成作品', async () => {
    const bad: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [{ t: 'setTime', value: 99 }],
        },
      ],
    }
    expect(() => buildStarterProject(bad)).toThrow('程序不合法')
    await expect(buildStarterSb3(bad)).rejects.toThrow('程序不合法')
  })
})
