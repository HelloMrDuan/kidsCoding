import 'fake-indexeddb/auto'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { loadCourseProject, removeCourseProject, restoreCourseProject, saveCourseProject } from './course-project-store'
import { sameScratchContents } from './same-scratch-contents'

describe('Scratch course verification', () => {
  const draft = { archive: new ArrayBuffer(3), stepIndex: 4, observed: true, revision: 5 }

  it('restores legacy achievements but requires a new verdict for the archive', () => {
    expect(restoreCourseProject({ ...draft, finished: true })).toEqual({
      ...draft, achievementEarned: true, verified: false,
    })
    expect(restoreCourseProject({ ...draft, finished: false })).toEqual({
      ...draft, achievementEarned: false, verified: false,
    })
    const checked = { ...draft, achievementEarned: true, verified: true }
    expect(restoreCourseProject(checked)).toEqual(checked)
    expect(restoreCourseProject(undefined)).toBeUndefined()
  })

  it('keeps verification across ZIP metadata changes and detects script and asset edits', async () => {
    const bundle = (script: string, sound: string, date: Date) => new JSZip()
      .file('project.json', script, { date })
      .file('chime.wav', sound, { date })
      .generateAsync({ type: 'arraybuffer' })
    const firstDate = new Date('2024-01-01T10:00:00Z')
    const secondDate = new Date('2024-01-02T10:00:00Z')
    const original = await bundle('original', 'chime', firstDate)

    expect(await sameScratchContents(original, await bundle('original', 'chime', secondDate))).toBe(true)
    expect(await sameScratchContents(original, await bundle('changed', 'chime', firstDate))).toBe(false)
    expect(await sameScratchContents(original, await bundle('original', 'quiet', firstDate))).toBe(false)
  })
})

describe('course project store identity guard (R4)', () => {
  it('rejects unknown/empty owners before touching IndexedDB', async () => {
    const project = {
      archive: new ArrayBuffer(8),
      stepIndex: 0,
      observed: false,
      achievementEarned: false,
      verified: false,
      revision: 0,
    }
    await expect(loadCourseProject('', 'G3-U1-L01')).rejects.toThrow('当前账号无法确认')
    await expect(loadCourseProject('someone', 'G3-U1-L01')).rejects.toThrow('当前账号无法确认')
    await expect(saveCourseProject('', 'G3-U1-L01', project)).rejects.toThrow('当前账号无法确认')
    await expect(removeCourseProject('guest:', 'G3-U1-L01')).rejects.toThrow('当前账号无法确认')
  })
})

describe('course project store legacy revision handoff (OPS-091 HOLD round 2)', () => {
  const seedBareGuest = async (lessonId: string, record: unknown) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-scratch-course-projects', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('projects')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.objectStore('projects').put(record, ['guest', lessonId])
    })
    db.close()
  }

  it('restored bare-guest archive saves with its restored revision, reopens, and stale saves still conflict', async () => {
    window.localStorage.clear()
    const owner = 'guest:revision-a'
    const lessonId = 'G2-U2-L02'
    await seedBareGuest(lessonId, {
      archive: new ArrayBuffer(4),
      stepIndex: 1,
      observed: true,
      achievementEarned: false,
      verified: false,
      revision: 5,
    })
    // Restore through the exclusive claim: revision is preserved, never
    // reset to 0 to bypass the optimistic check.
    const restored = await loadCourseProject(owner, lessonId)
    expect(restored?.revision).toBe(5)
    expect(restored?.stepIndex).toBe(1)
    // Edit and save with the restored revision.
    const edited = { ...restored!, stepIndex: 2 }
    await expect(saveCourseProject(owner, lessonId, edited)).resolves.toBe(6)
    // Close/reopen: the edited archive comes back at revision 6.
    const reopened = await loadCourseProject(owner, lessonId)
    expect(reopened?.revision).toBe(6)
    expect(reopened?.stepIndex).toBe(2)
    // The revision gate is intact: replaying the stale revision 5 save
    // still conflicts and does not overwrite.
    await expect(saveCourseProject(owner, lessonId, edited)).rejects.toThrow(/另一个页面/)
    expect((await loadCourseProject(owner, lessonId))?.stepIndex).toBe(2)
    // Another guest cannot restore the same archive after the claim.
    expect(await loadCourseProject('guest:revision-b', lessonId)).toBeUndefined()
  })
})

describe('course project store blocked write (OPS-091 HOLD follow-up)', () => {
  it('rejects with a friendly message when the local write is blocked mid-transaction', async () => {
    const project = {
      archive: new ArrayBuffer(8),
      stepIndex: 0,
      observed: false,
      achievementEarned: false,
      verified: false,
      revision: 0,
    }
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = original
      this.transaction.abort()
      return {} as ReturnType<typeof original>
    }
    try {
      await expect(saveCourseProject('guest:blocked-write', 'G2-U1-L03', project))
        .rejects.toThrow('操作失败')
    } finally {
      IDBObjectStore.prototype.put = original
    }
    // Retry after the block succeeds and lifts any deletion marker.
    await expect(saveCourseProject('guest:blocked-write', 'G2-U1-L03', project)).resolves.toBe(1)
  })
})

describe('course project store materialisation anomalies (OPS-091 HOLD closeout)', () => {
  const seedBareGuest = async (lessonId: string, record: unknown) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-scratch-course-projects', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('projects')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.objectStore('projects').put(record, ['guest', lessonId])
    })
    db.close()
  }
  const bareProject = {
    archive: new ArrayBuffer(4), stepIndex: 1, observed: true,
    achievementEarned: false, verified: false, revision: 5,
  }

  it('deletion marker landing before materialisation stops resurrection', async () => {
    window.localStorage.clear()
    const owner = 'guest:materialise-delete'
    const lessonId = 'G2-U3-L01'
    await seedBareGuest(lessonId, bareProject)
    window.localStorage.setItem('kc-lesson-draft-owner-v1', owner)
    // Simulate a concurrent delete committing after the pre-check but
    // before the materialisation transaction: the marker recheck
    // inside the transaction must stop the add.
    const original = IDBObjectStore.prototype.get
    let markerReads = 0
    IDBObjectStore.prototype.get = function (key: IDBValidKey) {
      if (Array.isArray(key) && String(key[1]).startsWith('deleted-v1:')) {
        markerReads += 1
        if (markerReads > 1) {
          const request = { result: { deletedAt: Date.now() }, error: null } as unknown as IDBRequest
          queueMicrotask(() => request.onsuccess?.(new Event('success')))
          return request
        }
      }
      return original.call(this, key)
    }
    try {
      expect(await loadCourseProject(owner, lessonId)).toBeUndefined()
    } finally {
      IDBObjectStore.prototype.get = original
    }
    // Nothing was materialised into the owner namespace.
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-scratch-course-projects', 1)
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const own = await new Promise((resolve, reject) => {
      const request = db.transaction('projects').objectStore('projects').get([owner, lessonId])
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    db.close()
    expect(own).toBeUndefined()
  })

  it('materialisation failure surfaces as an error, never as no saved work', async () => {
    window.localStorage.clear()
    const owner = 'guest:materialise-fail'
    const lessonId = 'G2-U3-L02'
    await seedBareGuest(lessonId, bareProject)
    window.localStorage.setItem('kc-lesson-draft-owner-v1', owner)
    const original = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function () {
      IDBObjectStore.prototype.add = original
      this.transaction.abort()
      return {} as ReturnType<typeof original>
    }
    try {
      await expect(loadCourseProject(owner, lessonId)).rejects.toThrow('恢复失败')
    } finally {
      IDBObjectStore.prototype.add = original
    }
    // The archive is still there and a retry restores it with revision.
    const restored = await loadCourseProject(owner, lessonId)
    expect(restored?.revision).toBe(5)
    expect(restored?.stepIndex).toBe(1)
  })
})

describe('OPS-082 HOLD 收口 1: completionPublished marker lifecycle', () => {
  it('ordinary save/import/edit without the flag preserves unpublished false; only explicit publish flips it', async () => {
    const owner = 'guest:marker-lifecycle'
    const base = {
      archive: new ArrayBuffer(8), stepIndex: 0, observed: true,
      achievementEarned: true, verified: true,
    }
    const r1 = await saveCourseProject(owner, 'G3-U1-L01', { ...base, completionPublished: false, revision: 0 })
    // 普通保存（不带标记）不得覆盖丢失 false。
    const r2 = await saveCourseProject(owner, 'G3-U1-L01', { ...base, revision: r1 })
    expect((await loadCourseProject(owner, 'G3-U1-L01'))?.completionPublished).toBe(false)
    // 导入保存（verified 清除、成就保留）同样保留 false。
    const r3 = await saveCourseProject(owner, 'G3-U1-L01', { ...base, verified: false, revision: r2 })
    const reopened = await loadCourseProject(owner, 'G3-U1-L01')
    expect(reopened?.completionPublished).toBe(false)
    expect(reopened?.achievementEarned).toBe(true)
    // 发布阶段显式补写 true 后，普通保存保留 true。
    const r4 = await saveCourseProject(owner, 'G3-U1-L01', { ...base, completionPublished: true, revision: r3 })
    await saveCourseProject(owner, 'G3-U1-L01', { ...base, revision: r4 })
    expect((await loadCourseProject(owner, 'G3-U1-L01'))?.completionPublished).toBe(true)
    // 乐观锁不变：过期 revision 仍冲突。
    await expect(saveCourseProject(owner, 'G3-U1-L01', { ...base, revision: r1 })).rejects.toThrow()
  })
})
