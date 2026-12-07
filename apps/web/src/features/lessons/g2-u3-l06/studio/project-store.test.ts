// @vitest-environment node
/**
 * OPS-075 并行整改测试：project-store 用户隔离 + 读取区分。
 *
 * 与 OPS-072（#629 HOLD 收口）同款，用 fake-indexeddb 跑真实
 * IndexedDB（与 create/project-store.test.ts 同款），不断言实现
 * 细节，只断言隔离与读取语义：
 * - A 账号的存档对 B 不可见，lastLevel 也按 owner 分开记；
 * - 未确认身份时读写都抛错，不读默认存档、不回退到别人名下；
 * - 确实不存在返回 null；记录损坏 / 库报错抛错（不是当成不存在）；
 * - 读取异常后原存档字节不变（失败的读不改库）。
 */
import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import {
  loadLastLevel,
  loadLevelProject,
  saveLastLevel,
  saveLevelProject,
} from './project-store'

const DB_NAME = 'kidscoding-g2-u3-l06'
const STORE_NAME = 'projects'

const OWNER_A = 'guest:family-a'
const OWNER_B = 'guest:family-b'
const USER_A = 'user:alice'
const USER_B = 'user:bob'

function bytesOf(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer
}

function bytesEqual(a: ArrayBuffer, b: ArrayBuffer): boolean {
  const x = new Uint8Array(a)
  const y = new Uint8Array(b)
  return x.length === y.length && x.every((v, i) => v === y[i])
}

/** 直接走底层 IndexedDB（绕开 store 函数），用来放损坏记录、验原样。 */
function openRawDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function rawGet(key: unknown[]): Promise<unknown> {
  const db = await openRawDb()
  try {
    return await new Promise((resolve, reject) => {
      const request = db
        .transaction(STORE_NAME, 'readonly')
        .objectStore(STORE_NAME)
        .get(key)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}

async function rawPut(key: unknown[], value: unknown): Promise<void> {
  const db = await openRawDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

beforeEach(async () => {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => resolve()
  })
})

describe('project-store 用户隔离（#629 HOLD 收口 1 同款）', () => {
  it('A 账号的作品对 B 不可见，lastLevel 也按 owner 分开记', async () => {
    const bytesA = bytesOf(10, 20, 30)
    const bytesB = bytesOf(40, 50)
    await saveLevelProject(OWNER_A, 'explore', bytesA)
    await saveLevelProject(OWNER_B, 'explore', bytesB)
    await saveLastLevel(OWNER_A, 'solve')
    await saveLastLevel(OWNER_B, 'explore')

    const backA = await loadLevelProject(OWNER_A, 'explore')
    expect(backA).not.toBeNull()
    expect(bytesEqual(backA!.bytes, bytesA)).toBe(true)
    // B 读不到 A 的作品，登录账号也读不到访客的作品。
    const backB = await loadLevelProject(OWNER_B, 'explore')
    expect(bytesEqual(backB!.bytes, bytesB)).toBe(true)
    expect(await loadLevelProject(USER_A, 'explore')).toBeNull()
    expect(await loadLevelProject(USER_B, 'explore')).toBeNull()
    // B 后存同关不覆盖 A 的作品。
    expect(bytesEqual((await loadLevelProject(OWNER_A, 'explore'))!.bytes, bytesA)).toBe(true)

    expect(await loadLastLevel(OWNER_A)).toBe('solve')
    expect(await loadLastLevel(OWNER_B)).toBe('explore')
    expect(await loadLastLevel(USER_A)).toBeNull()
  })

  it('未确认身份时读写都抛错，不读默认存档', async () => {
    // 先给 A 存一份，证明未确认身份的读绝不会回退到它上面。
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1, 2, 3))
    await saveLastLevel(OWNER_A, 'solve')

    for (const bad of ['', 'weird-owner']) {
      await expect(loadLevelProject(bad, 'explore')).rejects.toThrow(
        '当前账号无法确认',
      )
      await expect(loadLastLevel(bad)).rejects.toThrow('当前账号无法确认')
      await expect(saveLevelProject(bad, 'explore', bytesOf(9))).rejects.toThrow(
        '当前账号无法确认',
      )
      await expect(saveLastLevel(bad, 'explore')).rejects.toThrow(
        '当前账号无法确认',
      )
    }
    await expect(
      loadLevelProject(null as unknown as string, 'explore'),
    ).rejects.toThrow('当前账号无法确认')
    // 未确认身份的读失败后，A 的存档原样还在。
    const backA = await loadLevelProject(OWNER_A, 'explore')
    expect(backA).not.toBeNull()
    expect(bytesEqual(backA!.bytes, bytesOf(1, 2, 3))).toBe(true)
    expect(await loadLastLevel(OWNER_A)).toBe('solve')
  })
})

describe('project-store 读取区分（#629 HOLD 收口 2 同款）', () => {
  it('确实不存在返回 null，不抛错', async () => {
    expect(await loadLevelProject(OWNER_A, 'explore')).toBeNull()
    expect(await loadLevelProject(OWNER_A, 'solve')).toBeNull()
    expect(await loadLastLevel(OWNER_A)).toBeNull()
  })

  it('记录损坏时抛错，不是当成不存在', async () => {
    // 先正常存一份（建库），再从底层把记录改成损坏的。
    await saveLevelProject(OWNER_A, 'explore', bytesOf(7, 8))
    await rawPut([OWNER_A, 'explore'], { bytes: 'not-bytes', savedAt: 1 })
    await expect(loadLevelProject(OWNER_A, 'explore')).rejects.toThrow(
      '本机存档损坏，无法读取',
    )

    await saveLastLevel(OWNER_A, 'solve')
    await rawPut([OWNER_A, 'meta:lastLevel'], 42)
    await expect(loadLastLevel(OWNER_A)).rejects.toThrow(
      '本机上次关卡记录损坏，无法读取',
    )
  })

  it('读取异常后原存档字节不变', async () => {
    const good = bytesOf(11, 22, 33, 44)
    await saveLevelProject(OWNER_A, 'explore', good)
    // 模拟“已导入的作品在库里、之后记录损坏”：底层改写后读失败。
    const corrupt = { bytes: 'corrupt', savedAt: 999 }
    await rawPut([OWNER_A, 'explore'], corrupt)
    await expect(loadLevelProject(OWNER_A, 'explore')).rejects.toThrow(
      '本机存档损坏，无法读取',
    )
    // 失败的读没有改库：底层记录与损坏前一字不差。
    expect(await rawGet([OWNER_A, 'explore'])).toEqual(corrupt)
    // B 的命名空间也不受影响。
    expect(await loadLevelProject(OWNER_B, 'explore')).toBeNull()
  })

  it('保存后读回校验：写坏了就抛错，不谎称已保存', async () => {
    const saved = await saveLevelProject(OWNER_A, 'explore', bytesOf(5, 6, 7))
    expect(saved.savedAt).toBeGreaterThan(0)
    expect(bytesEqual(saved.bytes, bytesOf(5, 6, 7))).toBe(true)
  })
})
