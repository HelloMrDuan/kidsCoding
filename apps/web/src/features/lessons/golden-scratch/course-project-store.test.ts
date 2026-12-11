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
