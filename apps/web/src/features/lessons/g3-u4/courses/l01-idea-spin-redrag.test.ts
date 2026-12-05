/**
 * G3-U4-L01 检查器回归：重新拖入随机数积木后检查应通过。
 *
 * 根因（2026-12-02 真实浏览器验收，main b478c661）：
 * 学生把随机上界 3 改成 4，代码区显示“将点子编号设为 在 1 和 4 之间
 * 取随机数”，保存刷新后仍在；但检查 5 次都算出“抽了 38 次，出现 无；
 * 编号范围 0~0”“出现过 1 个不同点子，已抽列表 0 项”。
 *
 * 定位结论（本文件逐个候选形态实测）：
 * - 检查器 + 真实 VM 对一切忠实形态都判对：只改上界、重新拖入新积木
 *   （内联影子 / 独立影子积木块）、经真实 VM blocklyListen 复刻的
 *   完整 GUI 编辑（删旧块→拖入新块→连入输入→改上界为 4），全部通过。
 * - 该失败文案只在一种形态下出现：“将 点子编号 设为”的输入每次都
 *   算出 0（随机数积木被删、输入只剩空文本影子；或新积木未连入输入；
 *   或 FROM/TO 输入缺失），即检查器读到的工程里随机数积木没有连进
 *   输入框——与代码区显示不一致，是 GUI 工作区与 VM 保存状态 diverged，
 *   不是检查器读错、也不是判定标准错。判定标准不动（1 到 4 仍须通过）。
 * - 输入悬空指向已删积木 id 时 VM 会直接报错（抽 0 次），与本次
 *   38 次的文案不同，已排除；该形态只断言不静默通过。
 * - 检查器本身无状态：同一进程内先判旧工程失败、再判新工程通过，
 *   证明它读的是当次传入的最新工程，不读旧快照（调用方每次检查都
 *   经桥接 get-project 重新取当前作品，见 scratch-course-editor）。
 * - 失败形态下检查文案追加定位提示，让学生知道该重拖积木、保存、
 *   再检查，而不是反复点检查。
 */
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { judge } from './l01-idea-spin'
import { buildUnit4Project } from '../../../../../scripts/g3u4/courses-u4.mjs'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProject = { targets: Array<Record<string, any>> }

async function starterBytes(): Promise<ArrayBuffer> {
  const data = await readFile('public/scratch-samples/g3-u4-l01-golden-starter.sb3')
  return new Uint8Array(data).buffer
}

async function mutate(fn: (project: AnyProject) => void): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(await starterBytes())
  const project = JSON.parse(await zip.file('project.json')!.async('string')) as AnyProject
  fn(project)
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'arraybuffer' })
}

function spriteOf(project: AnyProject) {
  const sprite = project.targets.find((target) => target.name === '点子灯')
  if (!sprite) throw new Error('找不到点子灯角色')
  return sprite
}

function freshRandom() {
  return {
    opcode: 'operator_random',
    next: null,
    parent: 'g3t9',
    inputs: { FROM: [1, [4, '1']], TO: [1, [4, '4']] },
    fields: {},
    shadow: false,
    topLevel: false,
  }
}

/** 把上界 3 改成 4 的工程（学生修复后的正确形态）。 */
async function fixedBytes(): Promise<ArrayBuffer> {
  return mutate((project) => {
    spriteOf(project).blocks.g3t10.inputs.TO = [1, [4, '4']]
  })
}

/** 模拟“保存+刷新”：导出 → 全新 VM 载入 → 再导出，字节须仍可判通过。 */
async function roundTrip(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const { default: VirtualMachine } = await import('scratch-vm')
  const { ScratchStorage } = await import('scratch-storage')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vm: any = new VirtualMachine()
  vm.attachStorage(new ScratchStorage())
  await vm.loadProject(bytes.slice(0))
  const blob = await vm.saveProjectSb3()
  const out = await blob.arrayBuffer()
  vm.stopAll()
  vm.quit?.()
  return out
}

describe('G3-U4-L01 重新拖入随机数积木', () => {
  it('只把上界 3 改成 4：检查通过', { timeout: 60_000 }, async () => {
    const result = await judge(await fixedBytes(), 0)
    expect(result.passed, result.detail).toBe(true)
  })

  it('删旧积木、重新拖入新随机数积木（新 id、内联影子输入）：检查通过', { timeout: 60_000 }, async () => {
    const bytes = await mutate((project) => {
      const sprite = spriteOf(project)
      delete sprite.blocks.g3t10
      sprite.blocks.freshRnd1 = freshRandom()
      sprite.blocks.g3t9.inputs.VALUE = [3, 'freshRnd1', [10, '']]
    })
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(true)
  })

  it('重新拖入、FROM/TO 为独立影子积木块：检查通过', { timeout: 60_000 }, async () => {
    const bytes = await mutate((project) => {
      const sprite = spriteOf(project)
      delete sprite.blocks.g3t10
      sprite.blocks.freshRnd1 = {
        opcode: 'operator_random',
        next: null,
        parent: 'g3t9',
        inputs: { FROM: [1, 'shFrom'], TO: [1, 'shTo'] },
        fields: {},
        shadow: false,
        topLevel: false,
      }
      sprite.blocks.shFrom = {
        opcode: 'math_number', next: null, parent: 'freshRnd1',
        inputs: {}, fields: { NUM: ['1', null] }, shadow: true, topLevel: false,
      }
      sprite.blocks.shTo = {
        opcode: 'math_number', next: null, parent: 'freshRnd1',
        inputs: {}, fields: { NUM: ['4', null] }, shadow: true, topLevel: false,
      }
      sprite.blocks.g3t9.inputs.VALUE = [3, 'freshRnd1', [10, '']]
    })
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(true)
  })

  it('经真实 VM blocklyListen 复刻 GUI 编辑（删旧块→拖入新块→连入输入→改上界为 4）：检查通过', { timeout: 60_000 }, async () => {
    const { default: VirtualMachine } = await import('scratch-vm')
    const { ScratchStorage } = await import('scratch-storage')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm: any = new VirtualMachine()
    vm.attachStorage(new ScratchStorage())
    await vm.loadProject(await starterBytes())
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sprite = vm.runtime.targets.find((t: any) => t.sprite?.name === '点子灯')
    vm.setEditingTarget(sprite.id)
    vm.blockListener({ type: 'delete', blockId: 'g3t10' })
    // scratch-vm 的 adapter 直接解析 e.xml.outerHTML 的顶层 <block> 元素。
    vm.blockListener({
      type: 'create',
      blockId: 'freshRnd1',
      xml: {
        outerHTML:
          '<block type="operator_random" id="freshRnd1">' +
          '<value name="FROM"><shadow type="math_number" id="shF1"><field name="NUM">1</field></shadow></value>' +
          '<value name="TO"><shadow type="math_number" id="shT1"><field name="NUM">10</field></shadow></value>' +
          '</block>',
      },
    })
    vm.blockListener({ type: 'move', blockId: 'freshRnd1', newParentId: 'g3t9', newInputName: 'VALUE' })
    vm.blockListener({ type: 'change', blockId: 'shT1', element: 'field', name: 'NUM', newValue: '4' })
    const blob = await vm.saveProjectSb3()
    const bytes = await blob.arrayBuffer()
    const projectJson = JSON.parse(vm.toJSON()) as AnyProject
    const edited = spriteOf(projectJson)
    expect(edited.blocks.g3t9.inputs.VALUE).toEqual([3, 'freshRnd1', [10, '']])
    expect(edited.blocks.freshRnd1.inputs).toEqual({ FROM: [1, [4, '1']], TO: [1, [4, '4']] })
    expect('g3t10' in edited.blocks).toBe(false)
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(true)
    vm.stopAll()
    vm.quit?.()
  })

  it('保存+刷新往返（导出→新 VM 载入→再导出）后检查仍通过', { timeout: 60_000 }, async () => {
    const exported = await mutate((project) => {
      const sprite = spriteOf(project)
      delete sprite.blocks.g3t10
      sprite.blocks.freshRnd1 = freshRandom()
      sprite.blocks.g3t9.inputs.VALUE = [3, 'freshRnd1', [10, '']]
    })
    const reloaded = await roundTrip(exported)
    const result = await judge(reloaded, 0)
    expect(result.passed, result.detail).toBe(true)
  })

  it('检查器读最新工程而非旧快照：先判旧工程失败、再判新工程通过', { timeout: 60_000 }, async () => {
    const before = await judge(await starterBytes(), 0)
    expect(before.passed, before.detail).toBe(false)
    expect(before.detail).toContain('编号范围 1~3')
    const after = await judge(await fixedBytes(), 0)
    expect(after.passed, after.detail).toBe(true)
  })

  it('随机数积木被删、输入只剩空文本影子：判失败并给出定位提示', { timeout: 60_000 }, async () => {
    const bytes = await mutate((project) => {
      const sprite = spriteOf(project)
      delete sprite.blocks.g3t10
      sprite.blocks.g3t9.inputs.VALUE = [1, [10, '']]
    })
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(false)
    expect(result.detail).toContain('抽了 38 次，出现 无；编号范围 0~0')
    expect(result.detail).toContain('点子编号每次都是 0')
    expect(result.detail).toContain('重新检查')
    // 没有游离积木时不写“没有连进去”，避免把删块说成没连上。
    expect(result.detail).not.toContain('没有连进去')
  })

  it('新积木未连入输入、输入为空影子：判失败并给出定位提示', { timeout: 60_000 }, async () => {
    const bytes = await mutate((project) => {
      const sprite = spriteOf(project)
      delete sprite.blocks.g3t10
      const block = freshRandom() as Record<string, unknown>
      block.parent = null
      block.topLevel = true
      block.x = 300
      block.y = 200
      sprite.blocks.freshRnd1 = block
      sprite.blocks.g3t9.inputs.VALUE = [1, [10, '']]
    })
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(false)
    expect(result.detail).toContain('抽了 38 次，出现 无；编号范围 0~0')
    expect(result.detail).toContain('点子编号每次都是 0')
    // 游离积木形态：提示须写明积木没有连进去、要拖出来重连。
    expect(result.detail).toContain('没有连进去')
    expect(result.detail).toContain('拖出来')
  })

  it('随机数积木输入缺失：判失败并给出定位提示', { timeout: 60_000 }, async () => {
    const bytes = await mutate((project) => {
      spriteOf(project).blocks.g3t10.inputs = {}
    })
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(false)
    expect(result.detail).toContain('编号范围 0~0')
    expect(result.detail).toContain('点子编号每次都是 0')
  })

  it('输入悬空指向已删积木 id：判失败，不静默通过', { timeout: 60_000 }, async () => {
    const bytes = await mutate((project) => {
      const sprite = spriteOf(project)
      delete sprite.blocks.g3t10
      sprite.blocks.g3t9.inputs.VALUE = [3, 'g3t10', [10, '']]
    })
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('FROM/TO 影子 id 悬空（无对应积木块）：判失败，不静默通过', { timeout: 60_000 }, async () => {
    const bytes = await mutate((project) => {
      const sprite = spriteOf(project)
      delete sprite.blocks.g3t10
      sprite.blocks.freshRnd1 = {
        opcode: 'operator_random',
        next: null,
        parent: 'g3t9',
        inputs: { FROM: [1, 'ghostFrom'], TO: [1, 'ghostTo'] },
        fields: {},
        shadow: false,
        topLevel: false,
      }
      sprite.blocks.g3t9.inputs.VALUE = [3, 'freshRnd1', [10, '']]
    })
    const result = await judge(bytes, 0)
    expect(result.passed, result.detail).toBe(false)
  })
})

describe('G3-U4-L01 初始工程两段脚本纵向不重叠', () => {
  it('生成器：空格脚本与绿旗脚本纵向间距不小于 150', () => {
    const spec = buildUnit4Project('G3-U4-L01', {}) as unknown as {
      sprites: { scripts: { x: number; y: number }[] }[]
    }
    const ys = spec.sprites[0].scripts.map((script) => script.y).sort((a, b) => a - b)
    expect(ys.length).toBe(2)
    // 四块积木的脚本约占 140px；110 的旧间距（y 20 与 y 130）在打开时即重叠。
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(150)
  })

  it('已提交的初始 .sb3：两段顶层脚本纵向间距不小于 150', async () => {
    const zip = await JSZip.loadAsync(await starterBytes())
    const project = JSON.parse(await zip.file('project.json')!.async('string')) as AnyProject
    const sprite = spriteOf(project)
    const blocks = sprite.blocks as Record<string, { topLevel?: boolean; y?: number }>
    const ys = Object.values(blocks)
      .filter((block) => block.topLevel)
      .map((block) => block.y as number)
      .sort((a, b) => a - b)
    expect(ys).toEqual([20, 220])
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(150)
  })
})
