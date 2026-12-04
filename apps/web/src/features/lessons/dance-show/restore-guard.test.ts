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

import { hashOfSb3, isStarterOverwrite, sameTargetNames, sortedTargetNames } from './restore-guard'
import type { ScratchProject } from './evaluate-project'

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
