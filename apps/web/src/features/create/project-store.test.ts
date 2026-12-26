// @vitest-environment node
import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { newWorkId, workLibrary } from './project-store'

describe('Unified local project storage', () => {
  it('migrates legacy Scratch to guests only and preserves the original ID and archive', async () => {
    const id = '4db939db-aa8e-40f5-bade-637158763216'
    const sb3 = new Uint8Array([10, 42, 12]).buffer
    const request = indexedDB.open('kidscoding-scratch-create', 1)
    const done = new Promise<void>((resolve, reject) => {
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore('projects', { keyPath: 'id' })
        store.add({ id, name: '老作品', sb3, createdAt: 1, updatedAt: 2, revision: 4 })
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => { request.result.close(); resolve() }
    })
    await done
    const [guest, signedIn] = await Promise.all([workLibrary('guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa').open(id, 'scratch'), workLibrary('user:ada').open(id, 'scratch')])
    expect(guest).toMatchObject({ id, language: 'scratch', revision: 4, sb3 })
    expect(signedIn).toBeNull()
    expect(await workLibrary('guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa').list()).toHaveLength(1)
  })

  it('separates accounts, filters wrong language reads and refuses wrong-owner edits', async () => {
    const alice = workLibrary('user:alice')
    const bob = workLibrary('user:bob')
    const work = await alice.create('小程序', { language: 'python', source: 'print(1)' })
    expect((await alice.list()).map((item) => item.id)).toEqual([work.id])
    expect(await alice.open(work.id, 'scratch')).toBeNull()
    expect(await bob.list()).toEqual([])
    await expect(bob.rename(work.id, '不该访问')).rejects.toThrow('找不到')
    await expect(bob.delete(work.id)).rejects.toThrow('找不到')
    expect(await alice.open(work.id, 'python')).toMatchObject({ source: 'print(1)' })
  })

  it('commits just one writer at a revision and keeps copies independent and deleted IDs absent', async () => {
    const library = workLibrary('user:concurrent')
    const work = await library.create('测试', { language: 'python', source: '' })
    const writes = await Promise.allSettled([1, 2].map((number) =>
      library.save(work.id, work.revision, { language: 'python', source: String(number) })))
    expect(writes.map((write) => write.status).sort()).toEqual(['fulfilled', 'rejected'])
    const copy = await library.copy(work.id)
    await library.rename(work.id, '新名')
    await library.save(copy.id, copy.revision, { language: 'python', source: '独立内容' })
    expect(await library.open(work.id, 'python')).toMatchObject({ name: '新名', revision: 1 })
    expect(await library.open(copy.id, 'python')).toMatchObject({ source: '独立内容' })
    await library.delete(work.id)
    await expect(library.save(work.id, 1, { language: 'python', source: '陈旧写入' })).rejects.toThrow('找不到')
  })
})

describe('R4 guest isolation and exclusive legacy claim', () => {
  const A = 'guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const B = 'guest:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

  it('two concrete guests cannot see, open or delete each other\'s works', async () => {
    const a = workLibrary(A)
    const b = workLibrary(B)
    const work = await a.create('A 的作品', { language: 'python', source: 'print(1)' })
    expect((await a.list()).map((item) => item.id)).toContain(work.id)
    expect((await b.list()).map((item) => item.id)).not.toContain(work.id)
    expect(await b.open(work.id, 'python')).toBeNull()
    await expect(b.delete(work.id)).rejects.toThrow('找不到')
    expect(await a.open(work.id, 'python')).toMatchObject({ source: 'print(1)' })
  })

  it('unknown or empty owners are refused at the storage layer', () => {
    expect(() => workLibrary('')).toThrow('请重新确认')
    expect(() => workLibrary('guest:')).toThrow('请重新确认')
    expect(() => workLibrary('user:')).toThrow('请重新确认')
    expect(() => workLibrary('stranger')).toThrow('请重新确认')
    // Bare `guest` is a historical row value, never a caller identity.
    expect(() => workLibrary('guest')).toThrow('请重新确认')
    expect(() => workLibrary('guest:has space')).toThrow('请重新确认')
  })

  it('legacy archives are claimed copy-only by the first guest; the second guest gets nothing', async () => {
    // The legacy Scratch work seeded by the first test was claimed by
    // guest A there; guest B must not receive an automatic copy.
    const aList = await workLibrary(A).list()
    const legacy = aList.find((item) => item.name === '老作品')
    expect(legacy).toBeTruthy()
    const bList = await workLibrary(B).list()
    expect(bList.find((item) => item.name === '老作品')).toBeUndefined()
    // Idempotent for the claimant.
    expect((await workLibrary(A).list()).filter((item) => item.name === '老作品')).toHaveLength(1)
    // Deleting the claimant's copy does not delete the historical
    // original, the forced rescan does not resurrect it for A, and the
    // archive is not re-copied to the other guest afterwards.
    await workLibrary(A).delete(legacy!.id)
    expect((await workLibrary(A).list()).filter((item) => item.name === '老作品')).toHaveLength(0)
    expect((await workLibrary(B).list()).find((item) => item.name === '老作品')).toBeUndefined()
  })
})

describe('newWorkId without crypto.randomUUID (plain-http origin / old browser)', () => {
  it('falls back to getRandomValues and still mints a version-4 UUID', async () => {
    const real = globalThis.crypto
    // Simulate a non-secure context: randomUUID absent, getRandomValues present.
    vi.stubGlobal('crypto', { getRandomValues: real.getRandomValues.bind(real) })
    try {
      expect(newWorkId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      const work = await workLibrary('user:no-random-uuid').create('http 作品', { language: 'python', source: '' })
      expect(work.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
