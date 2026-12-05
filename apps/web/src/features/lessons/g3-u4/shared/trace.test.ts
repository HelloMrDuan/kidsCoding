/**
 * OPS-061：悬空积木引用的前置校验（judge VM 读取层）。
 *
 * 事故：学生作品里某块积木的输入引用了已被删除的积木时，judge VM 执行到
 * 这块积木直接崩溃，报错是英文原文 `Cannot read properties of null
 * (reading '_isHat')`，检查抽取 0 次。修复后读取层先校验，悬空时直接给
 * 中文错，不让 VM 读坏工程、不让英文报错抛给学生。
 */
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { judge as judgeL01 } from '../courses/l01-idea-spin'
import { findDanglingBlockReferences, runG3Project, validateProjectBlocks } from './trace'

type TestBlock = {
  opcode?: string
  next?: string | null
  parent?: string | null
  inputs?: Record<string, unknown>
  fields?: Record<string, unknown>
}
type Project = { targets: { name?: string; blocks?: Record<string, TestBlock> }[] }

async function starterBytes(): Promise<ArrayBuffer> {
  const data = await readFile('public/scratch-samples/g3-u4-l01-golden-starter.sb3')
  return new Uint8Array(data).buffer
}

async function mutatedBytes(mutate: (p: Project) => void): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(await starterBytes())
  const project = JSON.parse(await zip.file('project.json')!.async('string')) as Project
  mutate(project)
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'arraybuffer' })
}

function sprite(p: Project) {
  return p.targets.find((t) => t.name === '点子灯')!
}

/** 与 L01 检查器同一驱动：每 16 帧按 2 帧空格。 */
const drive = ({ frame }: { frame: number }) => ({ keys: { space: frame % 16 < 2 } })

describe('findDanglingBlockReferences（纯函数）', () => {
  const valid: Project = {
    targets: [
      {
        name: '点子灯',
        blocks: {
          a: { opcode: 'data_setvariableto', next: 'b', parent: null, inputs: { VALUE: [3, 'c', [10, '']] } },
          b: { opcode: 'looks_say', next: null, parent: 'a', inputs: { MESSAGE: [1, [10, '你好']] } },
          c: { opcode: 'operator_random', next: null, parent: 'a', inputs: { FROM: [1, [4, '1']], TO: [1, [4, '4']] } },
          d: { opcode: 'data_variable', next: null, parent: null, inputs: {}, fields: { VARIABLE: ['点子编号', 'v1'] } },
        },
      },
    ],
  }

  it('完好工程（含原始值影子、菜单引用）无悬空', () => {
    expect(findDanglingBlockReferences(valid)).toEqual([])
    expect(findDanglingBlockReferences(null)).toEqual([])
    expect(findDanglingBlockReferences({})).toEqual([])
    expect(findDanglingBlockReferences({ targets: 'nope' })).toEqual([])
  })

  it('输入 [3, 缺失 id, 原始值] 报 input 悬空', () => {
    const p = structuredClone(valid)
    p.targets[0].blocks!.a.inputs!.VALUE = [3, 'V5', [10, '']]
    const found = findDanglingBlockReferences(p)
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ target: '点子灯', blockId: 'a', kind: 'input', input: 'VALUE', ref: 'V5' })
  })

  it('输入 [1, 缺失 id] 与 [2, 块 id, 缺失影子 id] 各报一处', () => {
    const p = structuredClone(valid)
    p.targets[0].blocks!.a.inputs!.VALUE = [1, 'V5']
    const p2 = structuredClone(valid)
    p2.targets[0].blocks!.a.inputs!.VALUE = [2, 'c', 'V8']
    expect(findDanglingBlockReferences(p)).toHaveLength(1)
    const found2 = findDanglingBlockReferences(p2)
    expect(found2).toHaveLength(1)
    expect(found2[0]).toMatchObject({ kind: 'shadow', input: 'VALUE', ref: 'V8' })
  })

  it('已反序列化的 {block, shadow} 对象形态同样校验', () => {
    const p = structuredClone(valid)
    p.targets[0].blocks!.a.inputs!.VALUE = { name: 'VALUE', block: 'V5', shadow: null }
    expect(findDanglingBlockReferences(p)).toHaveLength(1)
  })

  it('next / parent 悬空各报一处，null 不报', () => {
    const p = structuredClone(valid)
    p.targets[0].blocks!.a.next = 'V5'
    const p2 = structuredClone(valid)
    p2.targets[0].blocks!.c.parent = 'V8'
    expect(findDanglingBlockReferences(p)).toMatchObject([{ kind: 'next', ref: 'V5' }])
    expect(findDanglingBlockReferences(p2)).toMatchObject([{ kind: 'parent', ref: 'V8' }])
  })

  it('validateProjectBlocks：悬空抛中文错，完好不抛', () => {
    expect(() => validateProjectBlocks(valid)).not.toThrow()
    expect(() => {
      const p = structuredClone(valid)
      p.targets[0].blocks!.a.inputs!.VALUE = [3, 'V5', [10, '']]
      validateProjectBlocks(p)
    }).toThrow(/已经被删除的积木/)
  })
})

describe('runG3Project 悬空引用（真实 VM）', () => {
  it('删除 operator_random（VALUE 悬空）：中文错、0 次抽取，不再是英文 _isHat', { timeout: 60_000 }, async () => {
    const trace = await runG3Project(
      await mutatedBytes((p) => { delete sprite(p).blocks!.g3t10 }),
      { frames: 120, seed: 20261201, drive: drive as never },
    )
    expect(trace.endReason).toBe('error')
    expect(trace.error ?? '').toMatch(/已经被删除的积木/)
    expect(trace.error ?? '').not.toMatch(/Cannot read|_isHat/)
    expect(trace.events.filter((e) => e.type === 'var')).toHaveLength(0)
  })

  it('删除 data_variable（INDEX 悬空）：中文错，不再是英文 _isHat', { timeout: 60_000 }, async () => {
    const trace = await runG3Project(
      await mutatedBytes((p) => { delete sprite(p).blocks!.g3t13 }),
      { frames: 120, seed: 20261201, drive: drive as never },
    )
    expect(trace.endReason).toBe('error')
    expect(trace.error ?? '').toMatch(/已经被删除的积木/)
    expect(trace.error ?? '').not.toMatch(/Cannot read|_isHat/)
  })

  it('next 悬空（VM 本不会崩）：前置校验同样拦下并给中文错', { timeout: 60_000 }, async () => {
    const trace = await runG3Project(
      await mutatedBytes((p) => { sprite(p).blocks!.g3t9.next = 'V5' }),
      { frames: 120, seed: 20261201, drive: drive as never },
    )
    expect(trace.endReason).toBe('error')
    expect(trace.error ?? '').toMatch(/已经被删除的积木/)
  })

  it('对照：完好初始工程无错、能抽到点子', { timeout: 60_000 }, async () => {
    const trace = await runG3Project(await starterBytes(), { frames: 120, seed: 20261201, drive: drive as never })
    expect(trace.error).toBeNull()
    const draws = trace.events.filter((e) => e.type === 'var' && e.name === '点子编号')
    expect(draws.length).toBeGreaterThan(0)
  })
})

describe('L01 检查器面向学生的报错', () => {
  it('悬空工程的检查结论含中文提示，不含英文原文', { timeout: 60_000 }, async () => {
    const result = await judgeL01(
      await mutatedBytes((p) => { delete sprite(p).blocks!.g3t10 }),
      0,
    )
    expect(result.passed).toBe(false)
    expect(result.detail).toMatch(/已经被删除的积木/)
    expect(result.detail).not.toMatch(/Cannot read|_isHat/)
  })
})
