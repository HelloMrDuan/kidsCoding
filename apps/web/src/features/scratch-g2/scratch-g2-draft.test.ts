import 'fake-indexeddb/auto'
import {describe, expect, it} from 'vitest'
import {readFileSync} from 'node:fs'
import path from 'node:path'
import {decodeSampleArchive, isG2Archive, isG2DraftKey, isG2LessonKey, readG2Draft} from './scratch-g2-draft'

describe('G2 local .sb3 draft guards', () => {
  it('accepts only sized ZIP buffers', () => {
    const ok = new Uint8Array(1024); ok[0] = 0x50; ok[1] = 0x4b
    expect(isG2Archive(ok.buffer)).toBe(true)
    expect(isG2Archive(new Uint8Array(1024).buffer)).toBe(false)
    expect(isG2Archive(new Uint8Array(10).buffer)).toBe(false)
    expect(isG2Archive('PK')).toBe(false)
  })
  it('decodes the checked-in base64 sample back to a real .sb3 zip and refuses junk', () => {
    const text = readFileSync(path.resolve(__dirname, '../../../public/scratch-samples/g2-u1-l01-park-friends.sb3.b64'), 'utf8')
    const archive = decodeSampleArchive(text)
    expect(new Uint8Array(archive)[0]).toBe(0x50)
    expect(new Uint8Array(archive)[1]).toBe(0x4b)
    expect(() => decodeSampleArchive('not base64 !!')).toThrow()
    expect(() => decodeSampleArchive(btoa('x'.repeat(400)))).toThrow()
  })
  it('keys drafts per G2 lesson only', () => {
    expect(isG2LessonKey('G2-U1-L01')).toBe(true)
    expect(isG2LessonKey('G3-U1-L02')).toBe(false)
    expect(isG2LessonKey('../G2-U1-L01')).toBe(false)
  })
  it('keeps practice archives separate from classroom drafts', () => {
    expect(isG2DraftKey('G2-U1-L01')).toBe(true)
    expect(isG2DraftKey('G2-U1-L01-basic')).toBe(true)
    expect(isG2DraftKey('G2-U1-L01-advanced')).toBe(true)
    expect(isG2DraftKey('G2-U1-L01-creative')).toBe(true)
    expect(isG2DraftKey('G2-U1-L01-project')).toBe(true)
    expect(isG2DraftKey('G2-U1-L01-extra')).toBe(false)
    expect(isG2DraftKey('kidscoding-draft:G2-U1-L01')).toBe(false)
    expect(isG2DraftKey('../G2-U1-L01-basic')).toBe(false)
  })
})

describe('G2 draft deletion-marker read error (OPS-091 HOLD closeout)', () => {
  it('marker read failure fails closed: legacy archive is not released', async () => {
    const owner = 'guest:marker-read-a'
    const lessonId = 'G2-U1-L01'
    const archive = new Uint8Array(1024)
    archive[0] = 0x50; archive[1] = 0x4b
    window.localStorage.setItem('kc-lesson-draft-owner-v1', owner)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-scratch-g2-v1', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('projects')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite')
      tx.objectStore('projects').put({ archive: archive.buffer, savedAt: '2026-01-01T00:00:00.000Z' }, lessonId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
    // fake-indexeddb clones ArrayBuffers into another realm, which
    // isG2Archive's instanceof check rejects; serve the legacy record
    // from this realm so the marker path is what decides release.
    const original = IDBObjectStore.prototype.get
    let markerFault = false
    IDBObjectStore.prototype.get = function (key: IDBValidKey) {
      if (key === lessonId) {
        const request = {
          result: { archive: archive.buffer, savedAt: '2026-01-01T00:00:00.000Z' }, error: null,
        } as unknown as IDBRequest
        queueMicrotask(() => request.onsuccess?.(new Event('success')))
        return request
      }
      if (markerFault && Array.isArray(key) && String(key[1]).startsWith('deleted-v1:')) {
        const request = { result: undefined, error: new Error('storage fault') } as unknown as IDBRequest
        queueMicrotask(() => request.onerror?.(new Event('error')))
        return request
      }
      return original.call(this, key)
    }
    try {
      // Sanity: with a readable (absent) marker the claimant reads it.
      expect(await readG2Draft(owner, lessonId)).not.toBeNull()
      markerFault = true
      // Not "no marker": the historical archive stays unreleased.
      expect(await readG2Draft(owner, lessonId)).toBeNull()
      markerFault = false
      // The fault hid it; it did not delete it.
      expect(await readG2Draft(owner, lessonId)).not.toBeNull()
    } finally {
      IDBObjectStore.prototype.get = original
    }
  })
})
