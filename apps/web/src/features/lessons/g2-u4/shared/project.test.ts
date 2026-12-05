/**
 * G2-U4 工程构造器测试：六节课每一个关卡的初始工程都必须
 * 1. 通过 Scratch 官方 scratch-parser 的 SB3 校验（不是自写规则）；
 * 2. 块链完整：next / parent / 输入引用都能解析；
 * 3. 生成的 .sb3 里素材齐全，md5ext 能对上。
 */

import { createRequire } from 'node:module'

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { U4_LESSONS } from '../lessons'
import { buildProject, buildSb3, type ScratchProjectJson } from './project'

type Target = Record<string, unknown> & {
  name: string
  isStage: boolean
  blocks: Record<string, BlockLike>
  variables?: Record<string, [string, string | number]>
  broadcasts?: Record<string, string>
  costumes: { md5ext: string; assetId: string }[]
}

type BlockLike = {
  opcode: string
  next: string | null
  parent: string | null
  inputs: Record<string, unknown>
  fields: Record<string, [string, string | null] | undefined>
}

const require = createRequire(import.meta.url)
const validate = require('scratch-parser') as (
  input: string,
  isSprite: boolean,
  callback: (error: unknown, result: unknown) => void,
) => void

function validateProject(project: ScratchProjectJson): Promise<void> {
  return new Promise((resolve, reject) => {
    validate(JSON.stringify(project), false, (error, result) => {
      if (error) reject(new Error(JSON.stringify(error)))
      else if (!result) reject(new Error('scratch-parser 没有返回结果'))
      else resolve()
    })
  })
}

function targetsOf(project: ScratchProjectJson): Target[] {
  return project.targets as Target[]
}

/** 收集输入编码里引用到的块 id（[1,id] / [2,id] / [3,id,...] 以及嵌套数组）。 */
function referencedIds(value: unknown, out: string[]): void {
  if (Array.isArray(value)) {
    for (const item of value) referencedIds(item, out)
  } else if (typeof value === 'string' && /^u4b\d+$/.test(value)) {
    out.push(value)
  }
}

function inspectProject(project: ScratchProjectJson, label: string): void {
  const targets = targetsOf(project)
  expect(targets.length, `${label} 至少要有舞台和一个角色`).toBeGreaterThan(1)
  expect(targets[0].isStage, `${label} 的第一个目标是舞台`).toBe(true)

  const allVariableIds = new Set<string>()
  const allBroadcastIds = new Set<string>()
  for (const target of targets) {
    for (const [id, entry] of Object.entries(target.variables ?? {})) {
      expect(Array.isArray(entry), `${label} 变量 ${id} 结构`).toBe(true)
      allVariableIds.add(id)
      expect(Array.isArray(entry) ? entry[0] : '', `${label} 变量 ${id} 名称`).not.toBe(undefined)
    }
    for (const [id, entry] of Object.entries(target.broadcasts ?? {})) {
      expect(typeof entry, `${label} 广播 ${id} 结构`).toBe('string')
      allBroadcastIds.add(id)
    }
    expect(target.costumes.length, `${label}/${target.name} 至少一个造型`).toBeGreaterThan(0)
  }

  for (const target of targets) {
    const ids = new Set(Object.keys(target.blocks))
    for (const [id, block] of Object.entries(target.blocks)) {
      expect(block.opcode, `${label}/${target.name}/${id} 缺 opcode`).toBeTruthy()
      if (block.next !== null) {
        expect(ids.has(block.next), `${label}/${target.name}/${id}.next 指向不存在的块 ${block.next}`).toBe(true)
      }
      if (block.parent !== null) {
        expect(ids.has(block.parent), `${label}/${target.name}/${id}.parent 指向不存在的块 ${block.parent}`).toBe(true)
      }
      const refs: string[] = []
      for (const input of Object.values(block.inputs ?? {})) referencedIds(input, refs)
      for (const ref of refs) {
        expect(ids.has(ref), `${label}/${target.name}/${id} 的输入引用不存在的块 ${ref}`).toBe(true)
      }
      for (const [fieldName, field] of Object.entries(block.fields ?? {})) {
        if (!field) continue
        const [name, ref] = field
        if (fieldName === 'VARIABLE') {
          expect(ref, `${label}/${target.name}/${id} 变量字段没有 id`).toBeTruthy()
          expect(allVariableIds.has(ref as string), `${label}/${target.name}/${id} 变量 ${name} 未声明`).toBe(true)
        }
        if (fieldName === 'BROADCAST_OPTION') {
          expect(ref, `${label}/${target.name}/${id} 广播字段没有 id`).toBeTruthy()
          expect(allBroadcastIds.has(ref as string), `${label}/${target.name}/${id} 广播 ${name} 未声明`).toBe(true)
        }
      }
    }
  }
}

describe('G2-U4 关卡初始工程', () => {
  it('每节课都有三个不同关卡，且引导信息完整', () => {
    expect(U4_LESSONS.map((lesson) => lesson.id)).toEqual([
      'G2-U4-L01',
      'G2-U4-L02',
      'G2-U4-L03',
      'G2-U4-L04',
      'G2-U4-L05',
      'G2-U4-L06',
    ])
    for (const lesson of U4_LESSONS) {
      expect(lesson.levels.map((level) => level.id), `${lesson.id} 关卡 id`).toEqual(['l1', 'l2', 'l3'])
      expect(new Set(lesson.levels.map((level) => level.kind)).size, `${lesson.id} 应有不同类型的关卡`).toBeGreaterThan(1)
      for (const level of lesson.levels) {
        expect(level.task.length, `${lesson.id}/${level.id} 任务说明`).toBeGreaterThan(10)
        expect(level.step.length, `${lesson.id}/${level.id} 步骤引导`).toBeGreaterThan(10)
        expect(level.hints, `${lesson.id}/${level.id} 三级提示`).toHaveLength(3)
        expect(new Set(level.hints).size, `${lesson.id}/${level.id} 三级提示必须不同`).toBe(3)
        for (const hint of level.hints) {
          expect(hint.length, `${lesson.id}/${level.id} 提示不能为空`).toBeGreaterThan(4)
        }
        expect(level.maxFrames, `${lesson.id}/${level.id} 帧上限`).toBeGreaterThanOrEqual(300)
        expect(level.maxFrames).toBeLessThanOrEqual(2400)
        expect(typeof level.judge, `${lesson.id}/${level.id} 判定函数`).toBe('function')
      }
    }
  })

  it('所有关卡初始工程都能通过 scratch-parser 的 SB3 校验且块链完整', async () => {
    for (const lesson of U4_LESSONS) {
      for (const level of lesson.levels) {
        const label = `${lesson.id}/${level.id}`
        const project = buildProject(level.starter)
        expect(project.meta.semver, `${label} semver`).toBe('3.0.0')
        inspectProject(project, label)
        await expect(validateProject(project), `${label} 未通过 scratch-parser`).resolves.toBeUndefined()
      }
    }
  })

  it('生成的 .sb3 包含 project.json 与全部造型素材', async () => {
    for (const lesson of U4_LESSONS) {
      for (const level of lesson.levels) {
        const label = `${lesson.id}/${level.id}`
        const sb3 = await buildSb3(level.starter)
        expect(sb3.byteLength, `${label} sb3 为空`).toBeGreaterThan(1000)
        const zip = await JSZip.loadAsync(sb3)
        expect(zip.file('project.json'), `${label} 缺 project.json`).toBeTruthy()
        const project = JSON.parse(await zip.file('project.json')!.async('string')) as ScratchProjectJson
        const needed = new Set<string>()
        for (const target of targetsOf(project)) {
          for (const costume of target.costumes) needed.add(costume.md5ext)
        }
        for (const md5ext of needed) {
          expect(zip.file(md5ext), `${label} 缺素材 ${md5ext}`).toBeTruthy()
        }
      }
    }
  })

  it('每个关卡都含有学生要亲手修改的角色脚本', () => {
    const studentTargetsByLesson: Record<string, string[]> = {
      'G2-U4-L01': ['说明书'],
      'G2-U4-L02': ['猫咪', '提示员'],
      'G2-U4-L03': ['裁判'],
      'G2-U4-L04': ['关卡管理员'],
      'G2-U4-L05': ['开始按钮'],
      'G2-U4-L06': ['发布员'],
    }
    for (const lesson of U4_LESSONS) {
      const expected = studentTargetsByLesson[lesson.id]
      expect(expected, `${lesson.id} 学生角色清单`).toBeTruthy()
      for (const level of lesson.levels) {
        const names = level.starter.sprites.map((sprite) => sprite.name)
        for (const name of expected) {
          expect(names, `${lesson.id}/${level.id} 缺角色 ${name}`).toContain(name)
        }
        for (const sprite of level.starter.sprites) {
          if (!expected.includes(sprite.name)) continue
          expect(sprite.scripts.length, `${lesson.id}/${level.id} ${sprite.name} 没有可编辑脚本`).toBeGreaterThan(0)
        }
      }
    }
  })
})
