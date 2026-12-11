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
