/**
 * OPS-071（P0-6）：恢复校验与保存守卫的回归测试。
 *
 * 覆盖三条 R1 子路径的判断：
 * - 默认工程（舞台 + Sprite1）与存档名集合不同 → 恢复校验不过；
 * - 合并后双舞台（同名舞台出现两次）→ 名集合长度不同 → 不过；
 * - 初始作品覆盖已保存作品 → 保存守卫拒绝；库里本来就是初始作品时不拦。
 */
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import {
  decidePersistSave,
  hashOfSb3,
  isStarterOverwrite,
  sameTargetNames,
  sortedTargetNames,
  validateRestoredProject,
} from './restore-guard'
import type { ScratchBlock, ScratchProject, ScratchTarget } from './evaluate-project'

function project(names: string[]): ScratchProject {
  return {
    targets: names.map((name, index) => ({
      isStage: index === 0,
      name,
      variables: {},
      lists: {},
      broadcasts: {},
      blocks: {},
      comments: {},
      costumes: [],
      sounds: [],
    })),
  } as unknown as ScratchProject
}

async function sb3(names: string[]): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(project(names)))
  return zip.generateAsync({ type: 'arraybuffer' })
}

describe('sameTargetNames', () => {
  it('同名集合、顺序不同视为同一份', () => {
    expect(sameTargetNames(project(['舞台', '猫', '说明书']), project(['说明书', '舞台', '猫']))).toBe(true)
  })

  it('GUI 默认工程（舞台 + Sprite1）与课程存档名集合不同', () => {
    expect(sameTargetNames(project(['舞台', 'Sprite1']), project(['舞台', '猫', '说明书']))).toBe(false)
  })

  it('合并后双舞台（同名出现两次）长度不同', () => {
    expect(sameTargetNames(project(['舞台', '舞台', '猫']), project(['舞台', '猫']))).toBe(false)
  })

  it('角色改名视为不同', () => {
    expect(sameTargetNames(project(['舞台', '猫']), project(['舞台', '小狗']))).toBe(false)
  })

  it('sortedTargetNames 排序后输出（按码点排序，仅用于集合比较）', () => {
    expect(sortedTargetNames(project(['猫', '舞台']))).toEqual(['猫', '舞台'])
  })
})

describe('isStarterOverwrite', () => {
  it('待写是初始作品、库里是非初始存档 → 拒绝', () => {
    expect(isStarterOverwrite('starter', 'child-work', 'starter')).toBe(true)
  })

  it('库里本来就是初始作品 → 不拦（内容相同，无损失）', () => {
    expect(isStarterOverwrite('starter', 'starter', 'starter')).toBe(false)
  })

  it('待写是孩子改过的作品 → 不拦', () => {
    expect(isStarterOverwrite('child-work', 'child-work', 'starter')).toBe(false)
  })

  it('待写与库里一致但都不是初始作品 → 不拦', () => {
    expect(isStarterOverwrite('child-work', 'child-work-v2', 'starter')).toBe(false)
  })
})

describe('hashOfSb3', () => {
  it('同一份字节哈希相同，不同名集合哈希不同', async () => {
    const a = await sb3(['舞台', '猫'])
    const b = await sb3(['舞台', '猫'])
    const c = await sb3(['舞台', 'Sprite1'])
    const ha = await hashOfSb3(a)
    const hb = await hashOfSb3(b)
    const hc = await hashOfSb3(c)
    expect(ha).not.toBeNull()
    expect(ha).toBe(hb)
    expect(ha).not.toBe(hc)
  })

  it('损坏/非 sb3 字节返回 null，不抛错', async () => {
    await expect(hashOfSb3(new Uint8Array([1, 2, 3]).buffer)).resolves.toBeNull()
    await expect(hashOfSb3(new Uint8Array([80, 75, 3, 4, 9, 0, 0, 0]).buffer)).resolves.toBeNull()
  })
})

/**
 * OPS-071 HOLD 整改项 1：恢复校验只看名字不够——同名角色换了脚本、
 * 变量或素材也必须认出来；同时 GUI 往返的规范化差异（id 重排、
 * key 顺序、画布坐标、meta/monitors）不能误判为“不是同一份”。
 */
function scriptBlocks(): Record<string, ScratchBlock> {
  return {
    b1: {
      opcode: 'event_whenflagclicked',
      next: 'b2',
      parent: null,
      topLevel: true,
      inputs: {},
      fields: {},
    },
    b2: {
      opcode: 'control_wait',
      next: 'b3',
      parent: 'b1',
      topLevel: false,
      inputs: { DURATION: [1, [5, '1']] },
      fields: {},
    },
    b3: {
      opcode: 'looks_say',
      next: null,
      parent: 'b2',
      topLevel: false,
      inputs: { MESSAGE: [1, [10, '你好']] },
      fields: {},
    },
  }
}

function catTarget(overrides: Record<string, unknown> = {}): ScratchTarget {
  return {
    isStage: false,
    name: '猫咪',
    variables: { v1: ['得分', 0] },
    lists: { l1: ['清单', ['苹果', '香蕉']] },
    broadcasts: { br1: '胜利' },
    blocks: scriptBlocks(),
    comments: {},
    costumes: [{ name: '造型1', assetId: 'a1', md5ext: 'a1.svg', dataFormat: 'svg' }],
    sounds: [{ name: '喵', assetId: 's1', md5ext: 's1.wav', dataFormat: 'wav' }],
    currentCostume: 0,
    ...overrides,
  } as unknown as ScratchTarget
}

function stageTarget(overrides: Record<string, unknown> = {}): ScratchTarget {
  return {
    isStage: true,
    name: '舞台',
    variables: {},
    lists: {},
    broadcasts: {},
    blocks: {},
    comments: {},
    costumes: [{ name: '背景1', assetId: 'bg1', md5ext: 'bg1.svg', dataFormat: 'svg' }],
    sounds: [],
    currentCostume: 0,
    ...overrides,
  } as unknown as ScratchTarget
}

function richProject(targets: ScratchTarget[]): ScratchProject {
  return { targets } as unknown as ScratchProject
}

/** 自定义积木（procedures_prototype）fixture：mutation 含 proccode 与参数。 */
const customMutation: Record<string, unknown> = {
  tagName: 'mutation',
  children: [],
  proccode: '跳 %n 步',
  argumentids: '["a1"]',
  argumentnames: '["步数"]',
  argumentdefaults: '["10"]',
  warp: 'false',
}

function customPrototype(mutation: Record<string, unknown>): ScratchBlock {
  return {
    opcode: 'procedures_prototype',
    next: null,
    parent: null,
    topLevel: true,
    inputs: {},
    fields: {},
    mutation,
  } as unknown as ScratchBlock
}

describe('validateRestoredProject', () => {
  it('内容相同、积木/变量 id 重排、key 顺序不同、画布坐标不同 → 通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const loadedBlocks: Record<string, ScratchBlock> = {
      x9: {
        opcode: 'event_whenflagclicked',
        next: 'x8',
        parent: null,
        topLevel: true,
        inputs: {},
        fields: {},
      },
      x8: {
        opcode: 'control_wait',
        next: 'x7',
        parent: 'x9',
        topLevel: false,
        inputs: { DURATION: [1, [5, '1']] },
        fields: {},
      },
      x7: {
        opcode: 'looks_say',
        next: null,
        parent: 'x8',
        topLevel: false,
        inputs: { MESSAGE: [1, [10, '你好']] },
        fields: {},
      },
    }
    // 画布坐标是 GUI 往返的规范化差异，不认。
    ;(loadedBlocks.x9 as unknown as Record<string, unknown>).x = 120
    ;(loadedBlocks.x9 as unknown as Record<string, unknown>).y = 80
    const loaded = richProject([
      catTarget({
        variables: { w9: ['得分', 0] },
        broadcasts: { br9: '胜利' },
        blocks: loadedBlocks,
      }),
      stageTarget(),
    ])
    expect(validateRestoredProject(loaded, saved)).toEqual({ ok: true })
  })

  it('同名角色换了积木 opcode → 不通过，原因指明积木', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({
      blocks: {
        ...scriptBlocks(),
        b2: { ...scriptBlocks().b2, opcode: 'control_repeat' },
      },
    })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('积木不一样')
  })

  it('同名角色只改了等待秒数 → 不通过（字段值也是内容）', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({
      blocks: {
        ...scriptBlocks(),
        b2: {
          ...scriptBlocks().b2,
          inputs: { DURATION: [1, [5, '2']] },
        },
      },
    })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('积木不一样')
  })

  it('同名角色只改了说话内容 → 不通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({
      blocks: {
        ...scriptBlocks(),
        b3: {
          ...scriptBlocks().b3,
          inputs: { MESSAGE: [1, [10, '再见']] },
        },
      },
    })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('积木不一样')
  })

  it('同名角色变量值变了 → 不通过，原因指明变量', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ variables: { v1: ['得分', 5] } })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('变量不一样')
  })

  it('同名角色变量改名 → 不通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ variables: { v1: ['分数', 0] } })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('变量不一样')
  })

  it('同名角色列表内容变了 → 不通过，原因指明列表', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ lists: { l1: ['清单', ['苹果', '橙子']] } })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('列表不一样')
  })

  it('同名角色广播改名 → 不通过，原因指明广播', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ broadcasts: { br1: '失败' } })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('广播消息不一样')
  })

  it('同名角色造型换了素材 → 不通过，原因指明造型', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({
      costumes: [{ name: '造型1', assetId: 'a2', md5ext: 'a2.svg', dataFormat: 'svg' }],
    })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('造型不一样')
  })

  it('同名角色少了一个声音 → 不通过，原因指明声音', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ sounds: [] })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('声音不一样')
  })

  it('同名角色当前造型变了 → 不通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ currentCostume: 1 })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('当前造型不一样')
  })

  /**
   * 收口整改项 1（ChatGPT 复审 HOLD）：恢复校验须补齐实际影响作品
   * 运行的有效内容——角色位置、朝向、大小、显示状态、自定义积木
   * mutation、造型顺序；序列化规范化（缺失字段按默认值、内部 id
   * 不认）继续保留。
   */
  it('同名角色位置变了 → 不通过，原因指明位置', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ x: 100, y: -50 })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('位置不一样')
  })

  it('同名角色朝向变了 → 不通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ direction: 180 })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('朝向不一样')
  })

  it('同名角色大小变了 → 不通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ size: 50 })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('大小不一样')
  })

  it('同名角色隐藏了 → 不通过，原因指明显示状态', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({ visible: false })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('显示状态不一样')
  })

  it('位置等字段缺失 → 按 Scratch 默认值补齐，通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const loaded = richProject([
      stageTarget(),
      catTarget({ x: 0, y: 0, direction: 90, size: 100, visible: true }),
    ])
    expect(validateRestoredProject(loaded, saved)).toEqual({ ok: true })
  })

  it('自定义积木 proccode 变了 → 不通过，原因指明积木', () => {
    const saved = richProject([
      stageTarget(),
      catTarget({ blocks: { p1: customPrototype(customMutation) } }),
    ])
    const changed = richProject([
      stageTarget(),
      catTarget({
        blocks: { p1: customPrototype({ ...customMutation, proccode: '转 %n 度' }) },
      }),
    ])
    const result = validateRestoredProject(changed, saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('积木不一样')
  })

  it('自定义积木 warp 变了 → 不通过（是否刷新屏幕运行也是有效内容）', () => {
    const saved = richProject([
      stageTarget(),
      catTarget({ blocks: { p1: customPrototype(customMutation) } }),
    ])
    const changed = richProject([
      stageTarget(),
      catTarget({ blocks: { p1: customPrototype({ ...customMutation, warp: 'true' }) } }),
    ])
    const result = validateRestoredProject(changed, saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('积木不一样')
  })

  it('自定义积木只有 mutation 内部 id 不同 → 通过（id 只是内部引用）', () => {
    const saved = richProject([
      stageTarget(),
      catTarget({ blocks: { p1: customPrototype(customMutation) } }),
    ])
    const loaded = richProject([
      stageTarget(),
      catTarget({
        blocks: { p1: customPrototype({ ...customMutation, argumentids: '["a9"]' }) },
      }),
    ])
    expect(validateRestoredProject(loaded, saved)).toEqual({ ok: true })
  })

  it('造型顺序调换 → 不通过，原因指明造型（顺序决定“下一个造型”）', () => {
    const twoCostumes = [
      { name: '造型1', assetId: 'a1', md5ext: 'a1.svg', dataFormat: 'svg' },
      { name: '造型2', assetId: 'a2', md5ext: 'a2.svg', dataFormat: 'svg' },
    ]
    const saved = richProject([stageTarget(), catTarget({ costumes: twoCostumes })])
    const changed = catTarget({ costumes: [twoCostumes[1], twoCostumes[0]] })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('造型不一样')
  })

  it('声音顺序调换 → 通过（声音顺序不影响运行）', () => {
    const twoSounds = [
      { name: '喵', assetId: 's1', md5ext: 's1.wav', dataFormat: 'wav' },
      { name: '汪', assetId: 's2', md5ext: 's2.wav', dataFormat: 'wav' },
    ]
    const saved = richProject([stageTarget(), catTarget({ sounds: twoSounds })])
    const loaded = richProject([
      stageTarget(),
      catTarget({ sounds: [twoSounds[1], twoSounds[0]] }),
    ])
    expect(validateRestoredProject(loaded, saved)).toEqual({ ok: true })
  })

  it('目标顺序调换 → 通过（按名字配对，不认顺序）', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const loaded = richProject([catTarget(), stageTarget()])
    expect(validateRestoredProject(loaded, saved)).toEqual({ ok: true })
  })

  it('角色数量不同 → 不通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const result = validateRestoredProject(richProject([stageTarget()]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('角色数量对不上')
  })

  it('舞台改名 → 不通过，原因指明保存的有哪一个', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = stageTarget({ name: '背景' })
    const result = validateRestoredProject(richProject([changed, catTarget()]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('舞台')
  })

  it('浮动积木多一块 → 不通过（没连上的积木也是作品内容）', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const changed = catTarget({
      blocks: {
        ...scriptBlocks(),
        f1: {
          opcode: 'motion_movesteps',
          next: null,
          parent: null,
          topLevel: true,
          inputs: { STEPS: [1, [5, '10']] },
          fields: {},
        },
      },
    })
    const result = validateRestoredProject(richProject([stageTarget(), changed]), saved)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('积木不一样')
  })

  it('变量输入引用 id 不同但名字相同 → 通过（id 只是内部引用）', () => {
    const withVarInput = (varId: string): Record<string, ScratchBlock> => ({
      b1: {
        opcode: 'event_whenflagclicked',
        next: 'b2',
        parent: null,
        topLevel: true,
        inputs: {},
        fields: {},
      },
      b2: {
        opcode: 'data_setvariableto',
        next: null,
        parent: 'b1',
        topLevel: false,
        inputs: { VALUE: [1, [10, '3']] },
        fields: { VARIABLE: ['得分', varId] },
      },
    })
    const saved = richProject([stageTarget(), catTarget({ blocks: withVarInput('v1') })])
    const loaded = richProject([stageTarget(), catTarget({ blocks: withVarInput('v9') })])
    expect(validateRestoredProject(loaded, saved)).toEqual({ ok: true })
  })

  it('meta / monitors 不同 → 通过（不是作品有效内容）', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const loaded = richProject([stageTarget(), catTarget()]) as unknown as Record<string, unknown>
    loaded.meta = { semver: '3.0.0', vm: '9.9.9', agent: 'other' }
    loaded.monitors = [
      { id: 'm1', mode: 'default', opcode: 'data_variable', params: { VARIABLE: '得分' }, value: 0 },
    ]
    expect(validateRestoredProject(loaded as unknown as ScratchProject, saved)).toEqual({
      ok: true,
    })
  })

  it('扩展不同 → 不通过', () => {
    const saved = richProject([stageTarget(), catTarget()])
    const loaded = richProject([stageTarget(), catTarget()]) as unknown as Record<string, unknown>
    loaded.extensions = ['music']
    expect(
      validateRestoredProject(loaded as unknown as ScratchProject, saved),
    ).toEqual({ ok: false, reason: '扩展不一样：保存的作品与编辑器里的扩展对不上' })
  })
})

describe('decidePersistSave', () => {
  const hashes = { incoming: 'h-new', stored: 'h-old', starter: 'h-starter' }

  it('回退态 + 待写是没改过的初始作品 → 拦截（fallback）', () => {
    expect(
      decidePersistSave({
        fellBack: true,
        explicitReset: false,
        incomingHash: 'h-starter',
        storedHash: 'h-old',
        starterHash: 'h-starter',
      }),
    ).toEqual({ blocked: true, reason: 'fallback' })
  })

  it('回退态 + 待写是改过的回退作品 → 照样拦截（旧守卫会漏网的洞）', () => {
    expect(
      decidePersistSave({
        fellBack: true,
        explicitReset: false,
        incomingHash: 'h-edited-fallback',
        storedHash: 'h-old',
        starterHash: 'h-starter',
      }),
    ).toEqual({ blocked: true, reason: 'fallback' })
  })

  it('显式重置/导入 + 回退态 → 放行（另一条用户明确点的路径）', () => {
    expect(
      decidePersistSave({
        fellBack: true,
        explicitReset: true,
        incomingHash: 'h-starter',
        storedHash: 'h-old',
        starterHash: 'h-starter',
      }),
    ).toEqual({ blocked: false, reason: null })
  })

  it('非回退态 + 待写是初始作品、库里是非初始存档 → 拦截（starter-overwrite）', () => {
    expect(
      decidePersistSave({
        fellBack: false,
        explicitReset: false,
        incomingHash: 'h-starter',
        storedHash: 'h-old',
        starterHash: 'h-starter',
      }),
    ).toEqual({ blocked: true, reason: 'starter-overwrite' })
  })

  it('非回退态 + 正常改动保存 → 放行', () => {
    expect(
      decidePersistSave({
        fellBack: false,
        explicitReset: false,
        incomingHash: hashes.incoming,
        storedHash: hashes.stored,
        starterHash: hashes.starter,
      }),
    ).toEqual({ blocked: false, reason: null })
  })

  it('哈希缺失（首次保存、无旧存档）→ 放行，不误拦', () => {
    expect(
      decidePersistSave({
        fellBack: false,
        explicitReset: false,
        incomingHash: 'h-starter',
        storedHash: null,
        starterHash: 'h-starter',
      }),
    ).toEqual({ blocked: false, reason: null })
  })
})
