/**
 * G2-U4 草稿库测试：账号、课程、关卡隔离；版本冲突不覆盖。
 */

import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { loadCourseDraft, mergeLevel, saveCourseDraft, type U4CourseDraft, type U4LevelDraft } from './storage'

function levelDraft(mark: number): U4LevelDraft {
  return {
    archive: new Uint8Array([80, 75, 3, 4, mark, 0, 0, 0]).buffer,
    updatedAt: 1000 + mark,
    passedAt: null,
    form: { name: `作品${mark}` },
  }
}

function courseDraft(mark: number): U4CourseDraft {
  return { lastLevel: 'l1', levels: { l1: levelDraft(mark) }, revision: 0 }
}

beforeEach(async () => {
  const databases = await indexedDB.databases()
  await Promise.all(
    databases.map(
      (info) =>
        new Promise<void>((resolve, reject) => {
          if (!info.name) return resolve()
          const request = indexedDB.deleteDatabase(info.name)
          request.onsuccess = () => resolve()
          request.onerror = () => reject(request.error)
          request.onblocked = () => resolve()
        }),
    ),
  )
})

describe('G2-U4 草稿库', () => {
  it('按 owner + 课程隔离保存与读取', async () => {
    const revision = await saveCourseDraft('user:kid-a', 'G2-U4-L01', courseDraft(1), 0)
    expect(revision).toBe(1)
    await saveCourseDraft('user:kid-b', 'G2-U4-L01', courseDraft(2), 0)
    await saveCourseDraft('user:kid-a', 'G2-U4-L02', courseDraft(3), 0)

    const a1 = await loadCourseDraft('user:kid-a', 'G2-U4-L01')
    const b1 = await loadCourseDraft('user:kid-b', 'G2-U4-L01')
    const a2 = await loadCourseDraft('user:kid-a', 'G2-U4-L02')
    expect(a1?.revision).toBe(1)
    expect(a1?.levels.l1.form.name).toBe('作品1')
    expect(b1?.levels.l1.form.name).toBe('作品2')
    expect(a2?.levels.l1.form.name).toBe('作品3')
  })

  it('旧版本号保存时拒绝覆盖，并保留已保存内容（含 archive 字节）', async () => {
    await saveCourseDraft('user:kid-a', 'G2-U4-L01', courseDraft(1), 0)
    await expect(saveCourseDraft('user:kid-a', 'G2-U4-L01', courseDraft(9), 0)).rejects.toThrow(/另一个页面/)
    const saved = await loadCourseDraft('user:kid-a', 'G2-U4-L01')
    expect(saved?.revision).toBe(1)
    expect(saved?.levels.l1.form.name).toBe('作品1')
    // OPS-071（R3）：revision 冲突时库里字节原样不动——锁防的是并发覆盖，
    // 页面拿对版本号但内容写错时，拦不住，需恢复校验 + 保存守卫补位。
    expect(Array.from(new Uint8Array(saved?.levels.l1.archive ?? new ArrayBuffer(0)))).toEqual([
      80, 75, 3, 4, 1, 0, 0, 0,
    ])
  })

  it('存储层不解析 archive：损坏字节照常存取，sb3 有效性由恢复校验层负责', async () => {
    // OPS-071 分层说明：saveCourseDraft 只做按 key 的存取与 revision 锁，
    // 不解析 .sb3（persistLastLevel 只改 lastLevel 时也不应重验旧 archive）；
    // 损坏/非 sb3 由 features/lessons/dance-show/restore-guard.ts 的
    // hashOfSb3（解析失败返回 null）与恢复时的名集合比对拦截。
    const corrupt = { ...courseDraft(1), levels: { l1: { ...levelDraft(1), archive: new Uint8Array([1, 2, 3]).buffer } } }
    await saveCourseDraft('user:kid-a', 'G2-U4-L01', corrupt, 0)
    const saved = await loadCourseDraft('user:kid-a', 'G2-U4-L01')
    expect(Array.from(new Uint8Array(saved?.levels.l1.archive ?? new ArrayBuffer(0)))).toEqual([1, 2, 3])
  })

  it('mergeLevel 只替换当前关卡并保留其他关卡', async () => {
    await saveCourseDraft('user:kid-a', 'G2-U4-L01', courseDraft(1), 0)
    const current = await loadCourseDraft('user:kid-a', 'G2-U4-L01')
    const merged = mergeLevel(current, 'l2', levelDraft(2))
    expect(merged.lastLevel).toBe('l2')
    expect(merged.levels.l1.form.name).toBe('作品1')
    expect(merged.levels.l2.form.name).toBe('作品2')
    expect(merged.revision).toBe(current?.revision)
    const revision = await saveCourseDraft('user:kid-a', 'G2-U4-L01', merged, current?.revision ?? 0)
    expect(revision).toBe(2)
    const reloaded = await loadCourseDraft('user:kid-a', 'G2-U4-L01')
    expect(Object.keys(reloaded?.levels ?? {}).sort()).toEqual(['l1', 'l2'])
  })

  it('裸 guest 历史草稿恢复后以恢复的 revision 保存、重开，旧 revision 仍冲突', async () => {
    window.localStorage.clear()
    const owner = 'guest:u4-revision-a'
    const lessonId = 'G2-U4-L03'
    const legacy = { ...courseDraft(7), revision: 3 }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-g2-u4-course', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('courses')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('courses', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.objectStore('courses').put(legacy, ['guest', lessonId])
    })
    db.close()

    const restored = await loadCourseDraft(owner, lessonId)
    expect(restored?.revision).toBe(3)
    expect(restored?.levels.l1.form.name).toBe('作品7')
    const edited = mergeLevel(restored, 'l2', levelDraft(8))
    await expect(saveCourseDraft(owner, lessonId, edited, restored!.revision)).resolves.toBe(4)
    const reopened = await loadCourseDraft(owner, lessonId)
    expect(reopened?.revision).toBe(4)
    expect(Object.keys(reopened?.levels ?? {}).sort()).toEqual(['l1', 'l2'])
    // Stale baseRevision still conflicts; nothing is overwritten.
    await expect(saveCourseDraft(owner, lessonId, edited, 3)).rejects.toThrow(/另一个页面/)
    expect(await loadCourseDraft('guest:u4-revision-b', lessonId)).toBeUndefined()
  })

  it('空账号没有草稿', async () => {
    expect(await loadCourseDraft('user:kid-none', 'G2-U4-L06')).toBeUndefined()
    // R4：未知/空身份在存储层 fail-closed，不读无 owner 数据。
    await expect(loadCourseDraft('', 'G2-U4-L06')).rejects.toThrow('当前账号无法确认')
  })

  it('物化失败显形为错误，绝不当成无存档', async () => {
    window.localStorage.clear()
    const owner = 'guest:u4-materialise-fail'
    const lessonId = 'G2-U4-L04'
    const legacy = { ...courseDraft(7), revision: 3 }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-g2-u4-course', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('courses')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('courses', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.objectStore('courses').put(legacy, ['guest', lessonId])
    })
    db.close()
    window.localStorage.setItem('kc-lesson-draft-owner-v1', owner)
    const original = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function () {
      IDBObjectStore.prototype.add = original
      this.transaction.abort()
      return {} as ReturnType<typeof original>
    }
    try {
      await expect(loadCourseDraft(owner, lessonId)).rejects.toThrow('恢复失败')
    } finally {
      IDBObjectStore.prototype.add = original
    }
    // Retry restores the archive with its revision intact.
    const restored = await loadCourseDraft(owner, lessonId)
    expect(restored?.revision).toBe(3)
    expect(restored?.levels.l1.form.name).toBe('作品7')
  })
})
