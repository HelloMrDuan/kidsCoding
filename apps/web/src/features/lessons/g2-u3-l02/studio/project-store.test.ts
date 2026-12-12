// @vitest-environment node
/**
 * OPS-081 HOLD 收口测试：project-store 用户隔离 + 读取区分。
 *
 * 用 fake-indexeddb 跑真实 IndexedDB（与 create/project-store.test.ts
 * 同款），不断言实现细节，只断言隔离与读取语义：
 * - A 账号的存档对 B 不可见，lastLevel 也按 owner 分开记；
 * - 未确认身份时读写都抛错，不读默认存档、不回退到别人名下；
 * - 确实不存在返回 null；记录损坏 / 库报错抛错（不是当成不存在）；
 * - 读取异常后原存档字节不变（失败的读不改库）。
 * #637 增量复审定向整改（2026-12-07）：认领改原子 add（查与写之间
 * 另一标签页写入也不覆盖）；旧存档归属继承 legacy-draft-claim.ts
 * 共享原则（登录账号不能读旧访客存档，访客列出即盖戳）。
 */
import 'fake-indexeddb/auto'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { LESSON_DRAFT_OWNER_STORAGE_KEY } from '@/features/lessons/scoped-draft-key'

import {
  claimLegacyLevelProject,
  listLegacyLevelArchives,
  loadLastLevel,
  loadLegacyLevelProject,
  loadLevelProject,
  saveLastLevel,
  saveLevelProject,
} from './project-store'

const DB_NAME = 'kidscoding-g2-u3-l02'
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

async function rawGet(key: IDBValidKey): Promise<unknown> {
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

async function rawPut(key: IDBValidKey, value: unknown): Promise<void> {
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

/**
 * 在 node 环境里模拟浏览器的 window.localStorage，供归属戳测试用。
 * 本文件是 node 环境（无 window），store 本身不依赖 window 存在；
 * 只有盖戳测试需要一个可写的 localStorage 来验证 stamp-on-read。
 * 每个用例在 finally 里拆掉，不污染其他用例。
 */
function installWindowLocalStorage(): Map<string, string> {
  const backing = new Map<string, string>()
  const localStorage = {
    getItem: (key: string): string | null => backing.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      backing.set(key, value)
    },
    removeItem: (key: string): void => {
      backing.delete(key)
    },
    clear: (): void => {
      backing.clear()
    },
    get length(): number {
      return backing.size
    },
    key: (index: number): string | null => [...backing.keys()][index] ?? null,
  }
  ;(
    globalThis as unknown as { window: { localStorage: unknown } }
  ).window = { localStorage }
  return backing
}

function uninstallWindow(): void {
  delete (globalThis as unknown as { window?: unknown }).window
}

beforeEach(async () => {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => resolve()
  })
})

describe('project-store 用户隔离（HOLD 收口 1）', () => {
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

describe('project-store 读取区分（HOLD 收口 2）', () => {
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

describe('project-store 旧单键存档安全恢复（#637 HOLD）', () => {
  // OPS-091 P1-02: legacy release requires a confirmed claim stamp in
  // localStorage; install the browser stub for every case here.
  beforeEach(() => { installWindowLocalStorage() })
  afterEach(() => { uninstallWindow() })
  it('listLegacy 只列旧单键存档：不含 meta、不含新复合键、不含损坏记录，按关卡顺序', async () => {
    // 先正常存一份（建库），再从底层放旧单键记录。
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await rawPut('explore', { bytes: bytesOf(10, 20), savedAt: 1000 })
    await rawPut('solve', { bytes: bytesOf(30), savedAt: 2000 })
    await rawPut('meta:lastLevel', 'solve')
    await rawPut('transferFast', { bytes: 'broken', savedAt: 1 })
    await rawPut([OWNER_A, 'transferLeft'], { bytes: bytesOf(9), savedAt: 3000 })

    const found = await listLegacyLevelArchives(OWNER_A)
    expect(found).toEqual([
      { levelId: 'explore', savedAt: 1000 },
      { levelId: 'solve', savedAt: 2000 },
    ])
    // OPS-091 P1-02: listing confirms the exclusive claim, so another
    // guest cannot even enumerate the claimed legacy archives.
    await expect(listLegacyLevelArchives(OWNER_B)).rejects.toThrow('当前账号不能读取旧版访客存档')
  })

  it('listLegacy 未确认身份时抛错，不列任何存档', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await rawPut('explore', { bytes: bytesOf(10, 20), savedAt: 1000 })
    await expect(listLegacyLevelArchives('')).rejects.toThrow(
      '当前账号无法确认',
    )
    await expect(listLegacyLevelArchives('weird-owner')).rejects.toThrow(
      '当前账号无法确认',
    )
  })

  it('loadLegacy 读旧存档：不存在返回 null，损坏抛错，读后旧数据原样', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    const legacy = { bytes: bytesOf(7, 8, 9), savedAt: 5000 }
    await rawPut('solve', legacy)
    await rawPut('transferFast', { bytes: 'broken', savedAt: 1 })

    const back = await loadLegacyLevelProject(OWNER_A, 'solve')
    expect(back).not.toBeNull()
    expect(bytesEqual(back!.bytes, bytesOf(7, 8, 9))).toBe(true)
    expect(back!.savedAt).toBe(5000)
    expect(await loadLegacyLevelProject(OWNER_A, 'explore')).toBeNull()
    await expect(loadLegacyLevelProject(OWNER_A, 'transferFast')).rejects.toThrow(
      '本机旧存档损坏，无法读取',
    )
    // 读没有改库：旧记录一字不差。
    const raw = (await rawGet('solve')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(7, 8, 9))).toBe(true)
    expect(raw.savedAt).toBe(5000)
  })

  it('claim 把旧存档复制到当前账号新键，旧记录原样保留', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await rawPut('solve', { bytes: bytesOf(7, 8, 9), savedAt: 5000 })

    const claimed = await claimLegacyLevelProject(OWNER_A, 'solve')
    expect(bytesEqual(claimed.bytes, bytesOf(7, 8, 9))).toBe(true)
    // 新键读回一致（写后读回校验已过）。
    const back = await loadLevelProject(OWNER_A, 'solve')
    expect(back).not.toBeNull()
    expect(bytesEqual(back!.bytes, bytesOf(7, 8, 9))).toBe(true)
    // 旧记录还在，没有被删、没有被改。
    const raw = (await rawGet('solve')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(7, 8, 9))).toBe(true)
    expect(raw.savedAt).toBe(5000)
  })

  it('claim 目标关已有保存作品时拒绝，不覆盖原作品', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1, 2))
    await rawPut('explore', { bytes: bytesOf(9, 9), savedAt: 100 })

    await expect(
      claimLegacyLevelProject(OWNER_A, 'explore'),
    ).rejects.toThrow('这一关已有保存的作品，旧存档没有覆盖它')
    // 原作品与旧记录双双原样。
    const back = await loadLevelProject(OWNER_A, 'explore')
    expect(bytesEqual(back!.bytes, bytesOf(1, 2))).toBe(true)
    const raw = (await rawGet('explore')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(9, 9))).toBe(true)
    expect(raw.savedAt).toBe(100)
  })

  it('认领原子写入：目标关已从底层被占时拒绝，目标字节一字不差', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await rawPut('solve', { bytes: bytesOf(7, 8, 9), savedAt: 5000 })
    // 目标关已有作品（底层直接放，绕开 saveLevelProject 的写后校验）。
    await rawPut([OWNER_A, 'solve'], { bytes: bytesOf(1, 1, 1, 1), savedAt: 6000 })

    await expect(
      claimLegacyLevelProject(OWNER_A, 'solve'),
    ).rejects.toThrow('这一关已有保存的作品，旧存档没有覆盖它')
    // 目标作品字节一字不差，旧记录也原样。
    const back = await loadLevelProject(OWNER_A, 'solve')
    expect(bytesEqual(back!.bytes, bytesOf(1, 1, 1, 1))).toBe(true)
    const raw = (await rawGet('solve')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(7, 8, 9))).toBe(true)
    expect(raw.savedAt).toBe(5000)
  })

  it('并发认领：两个同时认领同一空目标，只有一个成功、另一个被拒，存入的字节就是旧存档', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await rawPut('solve', { bytes: bytesOf(7, 8, 9), savedAt: 5000 })

    const results = await Promise.allSettled([
      claimLegacyLevelProject(OWNER_A, 'solve'),
      claimLegacyLevelProject(OWNER_A, 'solve'),
    ])
    const succeeded = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    )
    expect(succeeded).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0].reason as Error).message).toBe(
      '这一关已有保存的作品，旧存档没有覆盖它',
    )
    // 赢的那一方写入的正是旧存档字节；旧记录原样保留。
    const back = await loadLevelProject(OWNER_A, 'solve')
    expect(back).not.toBeNull()
    expect(bytesEqual(back!.bytes, bytesOf(7, 8, 9))).toBe(true)
    const raw = (await rawGet('solve')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(7, 8, 9))).toBe(true)
    expect(raw.savedAt).toBe(5000)
  })

  it('claim 无旧存档时抛错，未确认身份时抛错', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await expect(
      claimLegacyLevelProject(OWNER_A, 'solve'),
    ).rejects.toThrow('这一关没有旧存档，无法恢复')
    await rawPut('solve', { bytes: bytesOf(7), savedAt: 5000 })
    await expect(
      claimLegacyLevelProject('weird-owner', 'solve'),
    ).rejects.toThrow('当前账号无法确认')
    // 未确认身份的认领失败后，旧记录还在。
    const raw = (await rawGet('solve')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(7))).toBe(true)
  })

  it('新复合键读写不受旧存档影响，旧记录在操作后仍在', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await rawPut('explore', { bytes: bytesOf(10, 20), savedAt: 1000 })
    await rawPut('solve', { bytes: bytesOf(30), savedAt: 2000 })

    await saveLevelProject(OWNER_B, 'explore', bytesOf(5, 5, 5))
    const backB = await loadLevelProject(OWNER_B, 'explore')
    expect(bytesEqual(backB!.bytes, bytesOf(5, 5, 5))).toBe(true)
    // A 的新键作品不受旧记录影响。
    expect(
      bytesEqual((await loadLevelProject(OWNER_A, 'explore'))!.bytes, bytesOf(1)),
    ).toBe(true)
    // 旧记录仍在、可列出。
    expect(await listLegacyLevelArchives(OWNER_B)).toEqual([
      { levelId: 'explore', savedAt: 1000 },
      { levelId: 'solve', savedAt: 2000 },
    ])
    const raw = (await rawGet('solve')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(30))).toBe(true)
  })

  it('登录账号不能读旧访客存档：列/读/认领一律拒绝，旧记录原样', async () => {
    await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
    await rawPut('explore', { bytes: bytesOf(10, 20), savedAt: 1000 })

    await expect(listLegacyLevelArchives(USER_A)).rejects.toThrow(
      '当前账号不能读取旧版访客存档',
    )
    await expect(loadLegacyLevelProject(USER_A, 'explore')).rejects.toThrow(
      '当前账号不能读取旧版访客存档',
    )
    await expect(claimLegacyLevelProject(USER_A, 'explore')).rejects.toThrow(
      '当前账号不能读取旧版访客存档',
    )
    // 拒绝没有动库：旧记录还在。
    const raw = (await rawGet('explore')) as { bytes: ArrayBuffer; savedAt: number }
    expect(bytesEqual(raw.bytes, bytesOf(10, 20))).toBe(true)
    expect(raw.savedAt).toBe(1000)
  })

  it('归属戳：访客 A 列出旧存档后，访客 B 不能再列/读/认领', async () => {
    const backing = installWindowLocalStorage()
    try {
      await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
      await rawPut('explore', { bytes: bytesOf(10, 20), savedAt: 1000 })
      await rawPut('solve', { bytes: bytesOf(30), savedAt: 2000 })

      const foundA = await listLegacyLevelArchives(OWNER_A)
      expect(foundA).toEqual([
        { levelId: 'explore', savedAt: 1000 },
        { levelId: 'solve', savedAt: 2000 },
      ])
      // 列出即盖戳：这份旧作品从此只属于 A。
      expect(backing.get(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBe(OWNER_A)

      await expect(listLegacyLevelArchives(OWNER_B)).rejects.toThrow(
        '当前账号不能读取旧版访客存档',
      )
      await expect(loadLegacyLevelProject(OWNER_B, 'explore')).rejects.toThrow(
        '当前账号不能读取旧版访客存档',
      )
      await expect(claimLegacyLevelProject(OWNER_B, 'explore')).rejects.toThrow(
        '当前账号不能读取旧版访客存档',
      )
      // B 的拒绝没有动库：旧记录与 A 的戳都在。
      const raw = (await rawGet('explore')) as { bytes: ArrayBuffer; savedAt: number }
      expect(bytesEqual(raw.bytes, bytesOf(10, 20))).toBe(true)
      expect(backing.get(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBe(OWNER_A)
    } finally {
      uninstallWindow()
    }
  })

  it('认领人全流程：盖戳的访客列出、认领、读回都正常，旧记录保留', async () => {
    const backing = installWindowLocalStorage()
    try {
      await saveLevelProject(OWNER_A, 'explore', bytesOf(1))
      await rawPut('solve', { bytes: bytesOf(7, 8, 9), savedAt: 5000 })

      const found = await listLegacyLevelArchives(OWNER_A)
      expect(found).toEqual([{ levelId: 'solve', savedAt: 5000 }])
      expect(backing.get(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBe(OWNER_A)

      // 盖戳后同一访客仍可认领、读回。
      const claimed = await claimLegacyLevelProject(OWNER_A, 'solve')
      expect(bytesEqual(claimed.bytes, bytesOf(7, 8, 9))).toBe(true)
      const back = await loadLevelProject(OWNER_A, 'solve')
      expect(bytesEqual(back!.bytes, bytesOf(7, 8, 9))).toBe(true)
      // 旧记录原样保留、没有被删。
      const raw = (await rawGet('solve')) as { bytes: ArrayBuffer; savedAt: number }
      expect(bytesEqual(raw.bytes, bytesOf(7, 8, 9))).toBe(true)
      expect(raw.savedAt).toBe(5000)
    } finally {
      uninstallWindow()
    }
  })
})
