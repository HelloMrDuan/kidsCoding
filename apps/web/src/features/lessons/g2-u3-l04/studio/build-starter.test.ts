/**
 * OPS-073 build-starter 测试：生成的 .sb3 能被 parseSb3 解析，
 * 含 L04 角色名与真实 md5 资源，各关参数与 params.ts 一致。
 *
 * 只测生成物，不测教学判定（判定在 studio-core.test.ts 与
 * judge.vm.test.ts 里用真实 VM 跑）。
 */
import { createHash } from 'node:crypto'

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { parseSb3 } from '@/features/lessons/dance-show/evaluate-project'

import { compileProject } from '../compile'
import { L04_LEVEL_ORDER, L04_LEVELS, fallFrames } from '../params'
import {
  buildLevelStarterSb3,
  buildStarterProject,
  buildStarterSb3,
  L04_DEMO_PROGRAM,
  L04_STUDIO_ASSETS,
  starterProgramFor,
} from './build-starter'

const md5 = (s: string) =>
  createHash('md5').update(s, 'utf8').digest('hex')

async function readProjectJson(sb3: ArrayBuffer) {
  const zip = await JSZip.loadAsync(sb3)
  const file = zip.file('project.json')
  expect(file).not.toBeNull()
  return {
    zip,
    project: JSON.parse(await file!.async('string')) as {
      targets: Array<{
        isStage: boolean
        name: string
        variables?: Record<string, unknown>
        blocks?: Record<string, { opcode: string; inputs?: Record<string, unknown> }>
        costumes: Array<{ assetId: string; md5ext: string; name: string }>
        x?: number
        y?: number
      }>
    },
  }
}

describe('OPS-073 build-starter：每关初始作品', () => {
  it('素材 md5 是 SVG 内容的真实 md5（不是沙箱假 ID）', () => {
    for (const asset of Object.values(L04_STUDIO_ASSETS)) {
      expect(asset.md5).toBe(md5(asset.svg))
      expect(asset.md5).not.toBe(asset.sandboxId)
    }
  })

  it.each(L04_LEVEL_ORDER)(
    '关卡 %s：parseSb3 解析通过，恰好 1 个舞台，角色名与 compileProject 一致',
    async (levelId) => {
      const sb3 = await buildLevelStarterSb3(levelId)
      const parsed = await parseSb3(sb3)
      expect(parsed.targets).toHaveLength(4)
      expect(parsed.targets.filter((t) => t.isStage)).toHaveLength(1)
      expect(parsed.targets.map((t) => t.name)).toEqual([
        'Stage',
        '篮子',
        '红球',
        '蓝球',
      ])
      const compiled = compileProject(
        starterProgramFor(levelId),
        L04_LEVELS[levelId],
      )
      expect(parsed.targets.map((t) => t.name)).toEqual(
        compiled.targets.map((t) => t.name),
      )
    },
  )

  it.each(L04_LEVEL_ORDER)(
    '关卡 %s：zip 里是真实 SVG md5 资源，造型 assetId 与文件名一致',
    async (levelId) => {
      const sb3 = await buildLevelStarterSb3(levelId)
      const { zip, project } = await readProjectJson(sb3)
      const files = Object.keys(zip.files).sort()
      expect(files).toEqual(
        [
          'project.json',
          ...Object.values(L04_STUDIO_ASSETS).map((a) => `${a.md5}.svg`),
        ].sort(),
      )
      for (const target of project.targets) {
        for (const costume of target.costumes) {
          expect(costume.md5ext).toBe(`${costume.assetId}.svg`)
          const data = await zip.file(costume.md5ext)!.async('string')
          expect(md5(data)).toBe(costume.assetId)
        }
      }
      // 沙箱假 ID 一个都不剩。
      const text = JSON.stringify(project)
      for (const asset of Object.values(L04_STUDIO_ASSETS)) {
        expect(text).not.toContain(asset.sandboxId)
      }
    },
  )

  it.each(L04_LEVEL_ORDER)(
    '关卡 %s：下落脚本参数与 params.ts 一致（重复 fallFrames 次，每次 y 减 ballSpeed）',
    async (levelId) => {
      const level = L04_LEVELS[levelId]
      const sb3 = await buildLevelStarterSb3(levelId)
      const { project } = await readProjectJson(sb3)
      for (const ball of project.targets.slice(2)) {
        const blocks = Object.values(ball.blocks ?? {})
        const fallRepeat = blocks.find(
          (b) =>
            b.opcode === 'control_repeat' &&
            JSON.stringify(b.inputs?.TIMES) ===
              JSON.stringify([1, [6, String(fallFrames(level))]]),
        )
        expect(fallRepeat).toBeDefined()
        const fallMove = blocks.find(
          (b) =>
            b.opcode === 'motion_changeyby' &&
            JSON.stringify(b.inputs?.DY) ===
              JSON.stringify([1, [4, String(-level.ballSpeed)]]),
        )
        expect(fallMove).toBeDefined()
      }
    },
  )

  it('第一关 starter 就是演示程序（重复 40 次检查，没有隐藏）', async () => {
    const sb3 = await buildLevelStarterSb3('explore')
    const { project } = await readProjectJson(sb3)
    const red = project.targets[2]
    const opcodes = Object.values(red.blocks ?? {}).map((b) => b.opcode)
    expect(opcodes).toContain('control_repeat')
    expect(opcodes).toContain('control_if')
    expect(opcodes).toContain('sensing_touchingobject')
    expect(opcodes).toContain('data_changevariableby')
    expect(opcodes).not.toContain('looks_hide')
    expect(buildStarterProject(L04_DEMO_PROGRAM, L04_LEVELS.explore)).toEqual(
      buildStarterProject(starterProgramFor('explore'), L04_LEVELS.explore),
    )
  })

  it('其余三关 starter 是空程序：每球只有课程预置的 3 块下落积木', async () => {
    for (const levelId of ['solve', 'transferPoints', 'transferSlow'] as const) {
      const sb3 = await buildLevelStarterSb3(levelId)
      const { project } = await readProjectJson(sb3)
      for (const ball of project.targets.slice(2)) {
        expect(Object.keys(ball.blocks ?? {})).toHaveLength(3)
      }
    }
  })

  it('舞台变量是“得分”（kcl4_score），初始 0', async () => {
    const sb3 = await buildLevelStarterSb3('solve')
    const { project } = await readProjectJson(sb3)
    expect(project.targets[0].variables).toEqual({
      kcl4_score: ['得分', 0],
    })
  })

  it('buildStarterSb3 与 buildLevelStarterSb3 对同一关产出同一工程', async () => {
    const a = await buildStarterSb3(L04_DEMO_PROGRAM, L04_LEVELS.explore)
    const b = await buildLevelStarterSb3('explore')
    const pa = await readProjectJson(a)
    const pb = await readProjectJson(b)
    expect(pa.project).toEqual(pb.project)
  })
})
