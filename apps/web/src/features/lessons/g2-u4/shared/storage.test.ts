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
    const revision = await saveCourseDraft('kid-a', 'G2-U4-L01', courseDraft(1), 0)
    expect(revision).toBe(1)
    await saveCourseDraft('kid-b', 'G2-U4-L01', courseDraft(2), 0)
    await saveCourseDraft('kid-a', 'G2-U4-L02', courseDraft(3), 0)

    const a1 = await loadCourseDraft('kid-a', 'G2-U4-L01')
    const b1 = await loadCourseDraft('kid-b', 'G2-U4-L01')
    const a2 = await loadCourseDraft('kid-a', 'G2-U4-L02')
    expect(a1?.revision).toBe(1)
    expect(a1?.levels.l1.form.name).toBe('作品1')
    expect(b1?.levels.l1.form.name).toBe('作品2')
    expect(a2?.levels.l1.form.name).toBe('作品3')
  })

  it('旧版本号保存时拒绝覆盖，并保留已保存内容', async () => {
    await saveCourseDraft('kid-a', 'G2-U4-L01', courseDraft(1), 0)
    await expect(saveCourseDraft('kid-a', 'G2-U4-L01', courseDraft(9), 0)).rejects.toThrow(/另一个页面/)
    const saved = await loadCourseDraft('kid-a', 'G2-U4-L01')
    expect(saved?.revision).toBe(1)
    expect(saved?.levels.l1.form.name).toBe('作品1')
  })

  it('mergeLevel 只替换当前关卡并保留其他关卡', async () => {
    await saveCourseDraft('kid-a', 'G2-U4-L01', courseDraft(1), 0)
    const current = await loadCourseDraft('kid-a', 'G2-U4-L01')
    const merged = mergeLevel(current, 'l2', levelDraft(2))
    expect(merged.lastLevel).toBe('l2')
    expect(merged.levels.l1.form.name).toBe('作品1')
    expect(merged.levels.l2.form.name).toBe('作品2')
    expect(merged.revision).toBe(current?.revision)
    const revision = await saveCourseDraft('kid-a', 'G2-U4-L01', merged, current?.revision ?? 0)
    expect(revision).toBe(2)
    const reloaded = await loadCourseDraft('kid-a', 'G2-U4-L01')
    expect(Object.keys(reloaded?.levels ?? {}).sort()).toEqual(['l1', 'l2'])
  })

  it('空账号没有草稿', async () => {
    expect(await loadCourseDraft('kid-none', 'G2-U4-L06')).toBeUndefined()
  })
})
