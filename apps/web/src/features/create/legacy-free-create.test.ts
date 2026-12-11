// @vitest-environment node
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import { adoptLegacyFreeCreateWork, workLibrary } from './project-store'

const LEGACY = 'kidscoding-free-create'

function openLegacy(write: (store: IDBObjectStore) => void) {
  const request = indexedDB.open(LEGACY, 1)
  return new Promise<void>((resolve, reject) => {
    request.onupgradeneeded = () => {
      request.result.createObjectStore('projects', { keyPath: 'id' })
      request.result.createObjectStore('meta')
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('projects', 'readwrite')
      write(tx.objectStore('projects'))
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
  })
}

async function readLegacy(id: string) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(LEGACY)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
  try {
    return await new Promise<{ id: string; name: string; sb3: ArrayBuffer } | undefined>((resolve, reject) => {
      const request = db.transaction('projects', 'readonly').objectStore('projects').get(id)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}

function deleteDatabase(name: string) {
  return new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(name)
    request.onsuccess = () => resolve()
    request.onerror = () => resolve()
    request.onblocked = () => resolve()
  })
}

describe('retired free-create library handoff', () => {
  beforeEach(async () => {
    await deleteDatabase(LEGACY)
    await deleteDatabase('kidscoding-create')
    await deleteDatabase('kidscoding-scratch-create')
  })
  it('copies guest works into the unified library, keeps IDs and never deletes the old database', async () => {
    const sb3 = new Uint8Array([80, 75, 3, 4]).buffer
    await openLegacy((store) => {
      store.put({ id: 'legacy-1', name: '旧作品甲', sb3, savedAt: 1234, byteLength: 4 })
      store.put({ id: 'legacy-2', name: '旧作品乙', sb3, savedAt: 5678, byteLength: 4 })
    })

    const guest = workLibrary('guest:11111111-1111-4111-8111-111111111111')
    const listed = await guest.list()
    expect(listed.map((item) => item.id).sort()).toEqual(['legacy-1', 'legacy-2'])
    expect(await guest.open('legacy-1', 'scratch')).toMatchObject({
      id: 'legacy-1',
      name: '旧作品甲',
      language: 'scratch',
      createdAt: 1234,
      updatedAt: 1234,
      revision: 0,
      sb3,
    })
    // Legacy rows are still present, byte for byte, after the migration.
    expect(await readLegacy('legacy-1')).toMatchObject({ id: 'legacy-1', name: '旧作品甲', sb3 })
    expect(await readLegacy('legacy-2')).toMatchObject({ id: 'legacy-2', name: '旧作品乙' })
  })

  it('adopts an old deep link only through the exclusive guest claim', async () => {
    const sb3 = new Uint8Array([9, 8, 7]).buffer
    await openLegacy((store) => store.put({ id: 'legacy-deep', name: '深的作品', sb3, savedAt: 42 }))
    const guestA = 'guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const guestB = 'guest:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

    // A signed-in account cannot inherit the guest archive via bookmark.
    expect(await adoptLegacyFreeCreateWork('user:ada', 'legacy-deep')).toBeNull()
    expect(await workLibrary('user:ada').list()).toEqual([])

    const adopted = await adoptLegacyFreeCreateWork(guestA, 'legacy-deep')
    expect(adopted).toMatchObject({ id: 'legacy-deep', name: '深的作品', language: 'scratch' })
    expect(await workLibrary(guestA).open('legacy-deep', 'scratch')).toMatchObject({ id: 'legacy-deep', sb3 })
    // Second open reuses the adopted copy instead of adding another one.
    expect(await adoptLegacyFreeCreateWork(guestA, 'legacy-deep')).toMatchObject({ id: 'legacy-deep' })
    // Guest B and accounts cannot take the same historical work.
    expect(await adoptLegacyFreeCreateWork(guestB, 'legacy-deep')).toBeNull()
    expect(await workLibrary(guestB).list()).toEqual([])
    expect(await adoptLegacyFreeCreateWork('user:bob', 'legacy-deep')).toBeNull()
    // The work named in the old database still exists.
    expect(await readLegacy('legacy-deep')).toMatchObject({ id: 'legacy-deep' })
  })

  it('concurrent bookmark adoption by two guests lets exactly one win', async () => {
    const sb3 = new Uint8Array([1, 2, 3]).buffer
    await openLegacy((store) => store.put({ id: 'legacy-race', name: '竞抢作品', sb3, savedAt: 7 }))
    const guestA = 'guest:cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    const guestB = 'guest:dddddddd-dddd-4ddd-8ddd-dddddddddddd'
    const [a, b] = await Promise.all([
      adoptLegacyFreeCreateWork(guestA, 'legacy-race'),
      adoptLegacyFreeCreateWork(guestB, 'legacy-race'),
    ])
    expect([a, b].filter(Boolean)).toHaveLength(1)
    const winner = a ? guestA : guestB
    const loser = a ? guestB : guestA
    expect(await workLibrary(winner).open('legacy-race', 'scratch')).not.toBeNull()
    expect(await workLibrary(loser).open('legacy-race', 'scratch')).toBeNull()
  })

  it('a deleted migrated work does not resurrect on relist or bookmark', async () => {
    const sb3 = new Uint8Array([4, 5, 6]).buffer
    await openLegacy((store) => store.put({ id: 'legacy-del', name: '待删作品', sb3, savedAt: 9 }))
    const guestA = 'guest:eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
    expect(await adoptLegacyFreeCreateWork(guestA, 'legacy-del')).not.toBeNull()
    await workLibrary(guestA).delete('legacy-del')
    expect((await workLibrary(guestA).list()).map((w) => w.id)).not.toContain('legacy-del')
    expect(await adoptLegacyFreeCreateWork(guestA, 'legacy-del')).toBeNull()
    // Historical original preserved.
    expect(await readLegacy('legacy-del')).toMatchObject({ id: 'legacy-del' })
  })

  it('returns null for a legacy ID that does not exist', async () => {
    expect(await adoptLegacyFreeCreateWork('guest:ffffffff-ffff-4fff-8fff-ffffffffffff', 'missing')).toBeNull()
  })
})
