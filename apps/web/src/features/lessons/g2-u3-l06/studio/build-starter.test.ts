/**
 * OPS-075 build-starter 测试：每关生成的 .sb3 必须是真实可解析的
 * Scratch 工程——恰好 1 个舞台、角色名与 compileProject 一致、
 * 三个造型是真实 SVG md5 资源、关卡参数与 params.ts 一致。
 *
 * md5 期望值来自沙箱宿主内置 SVG 的实算（与 build-starter.ts
 * 的注释一致），不是从被测代码里抄来的：测试里重新计算 zip 内
 * SVG 文件的 md5 再比对。
 */

import { createHash } from 'node:crypto'

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { parseSb3 } from '@/features/lessons/dance-show/evaluate-project'

import { L06_LEVEL_ORDER, L06_LEVELS, type LevelId } from '../params'
import { referenceProgram } from '../reference'
import {
  buildLevelStarterSb3,
  buildStarterProject,
  L06_BUGGY_PROGRAM,
  L06_DEMO_PROGRAM,
  L06_REFERENCE_PROGRAM,
  L06_STUDIO_ASSETS,
  starterProgramFor,
} from './build-starter'

const md5 = (s: string) => createHash('md5').update(s).digest('hex')

type SbBlock = {
  opcode: string
  inputs?: Record<string, unknown>
}

function blocksOf(project: ReturnType<typeof buildStarterProject>, name: string) {
  const target = project.targets.find((t) => t.name === name)
  expect(target).toBeDefined()
  return target!.blocks as Record<string, SbBlock>
}

function dyValues(project: ReturnType<typeof buildStarterProject>) {
  const blocks = blocksOf(project, '水果')
  return Object.values(blocks)
    .filter((b) => b.opcode === 'motion_changeyby')
    .map((b) => {
      const dy = (b.inputs?.DY as unknown[])?.[1] as unknown[]
      return dy?.[1] as string
    })
}

describe('OPS-075 build-starter（真实 .sb3）', () => {
  it.each(L06_LEVEL_ORDER)(
    '%s 关：.sb3 能被 parseSb3 解析，恰好 1 个舞台，角色名与 compileProject 一致',
    async (levelId: LevelId) => {
      const sb3 = await buildLevelStarterSb3(levelId)
      const project = await parseSb3(sb3)
      expect(project.targets.filter((t) => t.isStage).length).toBe(1)
      expect(project.targets.map((t) => t.name).sort()).toEqual([
        'Stage',
        '水果',
        '篮子',
      ])
      // 三个造型的 assetId 都是真实 md5，不是沙箱假 ID。
      // parseSb3 的 ScratchTarget 类型只声明了造型名，这里按
      // project.json 的实际结构读 assetId / md5ext。
      for (const target of project.targets) {
        const costumes = target.costumes as unknown as Array<{
          assetId: string
          md5ext: string
        }>
        for (const costume of costumes) {
          expect(costume.assetId).toMatch(/^[0-9a-f]{32}$/)
          expect(costume.md5ext).toBe(`${costume.assetId}.svg`)
        }
      }
    },
  )

  it('zip 里三个 SVG 文件的 md5 与 build-starter 声明的真实 md5 一致', async () => {
    const sb3 = await buildLevelStarterSb3('solve')
    const zip = await JSZip.loadAsync(sb3)
    for (const asset of Object.values(L06_STUDIO_ASSETS)) {
      const file = zip.file(`${asset.md5}.svg`)
      expect(file).not.toBeNull()
      const text = await file!.async('string')
      expect(md5(text)).toBe(asset.md5)
      expect(text).toBe(asset.svg)
    }
    expect(zip.file('project.json')).not.toBeNull()
  })

  it('各关参数与 params.ts 一致：下落速度按关区分，倒计时 20 秒', () => {
    // 初始作品本身：solve 关是空程序、没有下落积木，所以用参考做法
    // 编译到各关参数上，验证下落速度确实按关写入工程。
    const solve = buildStarterProject(
      L06_REFERENCE_PROGRAM,
      L06_LEVELS.solve,
    )
    expect(dyValues(solve)).toEqual(
      expect.arrayContaining([String(-L06_LEVELS.solve.fruitSpeed)]),
    )
    const fast = buildStarterProject(
      referenceProgram(L06_LEVELS.transferFast),
      L06_LEVELS.transferFast,
    )
    expect(dyValues(fast)).toEqual(
      expect.arrayContaining([String(-L06_LEVELS.transferFast.fruitSpeed)]),
    )
    // 舞台变量“时间”的初值就是本关的 timeLimitSeconds。
    const stage = buildStarterProject(starterProgramFor('explore'), L06_LEVELS.explore)
    expect(
      (stage.targets[0].variables as Record<string, unknown[]>).kcl6_time?.[1],
    ).toBe(L06_LEVELS.explore.timeLimitSeconds)
  })

  it('第一关初始作品是演示程序（含真实随机出生），第二关从空程序开始', () => {
    const explore = buildStarterProject(L06_DEMO_PROGRAM, L06_LEVELS.explore)
    const fruitBlocks = blocksOf(explore, '水果')
    expect(
      Object.values(fruitBlocks).some((b) => b.opcode === 'operator_random'),
    ).toBe(true)
    const solve = buildStarterProject(starterProgramFor('solve'), L06_LEVELS.solve)
    expect(Object.keys(blocksOf(solve, '水果')).length).toBe(0)
  })

  it('第三关 A 初始作品是毛病程序：记分在“如果”外面、且没有“隐藏”', () => {
    const fix = buildStarterProject(L06_BUGGY_PROGRAM, L06_LEVELS.transferFix)
    const fruitBlocks = Object.values(blocksOf(fix, '水果'))
    expect(fruitBlocks.some((b) => b.opcode === 'data_changevariableby')).toBe(true)
    expect(fruitBlocks.some((b) => b.opcode === 'looks_hide')).toBe(false)
    expect(fruitBlocks.some((b) => b.opcode === 'control_if')).toBe(false)
    expect(starterProgramFor('transferFix')).toEqual(L06_BUGGY_PROGRAM)
  })
})
