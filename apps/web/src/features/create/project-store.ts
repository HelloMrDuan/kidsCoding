import { BRIDGE_MAX_PAYLOAD_BYTES } from '@/features/lessons/dance-show/gui-bridge'
import { isConcreteGuestOwner, isGuestOwner, isKnownOwner } from '@/features/lessons/legacy-draft-claim'

export { isGuestOwner }

export const MAX_PROJECT_BYTES = 3 * Math.floor(BRIDGE_MAX_PAYLOAD_BYTES / 4)
export const MAX_PYTHON_BYTES = 128 * 1024
export const MAX_NAME_LENGTH = 60

export type WorkLanguage = 'scratch' | 'python'
export type WorkData = { language: 'scratch'; sb3: ArrayBuffer } | { language: 'python'; source: string }
export type WorkSummary = { id: string; name: string; language: WorkLanguage; createdAt: number; updatedAt: number; revision: number }
export type Work = Omit<WorkSummary, 'language'> & WorkData
type StoredWork = Work & { owner: string }
const DATABASE = 'kidscoding-create'
const STORE = 'works'
/** Retired standalone workshop (/studio/scratch/free). Read-only source. */
const LEGACY_FREE_DATABASE = 'kidscoding-free-create'

function open(name: string, upgrade: (db: IDBDatabase) => void) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('此浏览器无法访问本机作品库。')); return }
    const request = indexedDB.open(name, 1)
    let blocked = false
    request.onupgradeneeded = () => upgrade(request.result)
    request.onblocked = () => { blocked = true; reject(new Error('请关闭其他正在打开作品库的页面后重试。')) }
    request.onerror = () => reject(new Error('无法打开本机作品库。'))
    request.onsuccess = () => {
      if (blocked) request.result.close()
      else resolve(request.result)
    }
  })
}

function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transact<T>(db: IDBDatabase, stores: string | string[], mode: IDBTransactionMode, act: (tx: IDBTransaction) => Promise<T>) {
  const tx = db.transaction(stores, mode)
  const committed = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(new Error('无法写入或读取本机作品，请检查浏览器存储空间后重试。'))
  })
  try {
    const [value] = await Promise.all([act(tx), committed])
    return value
  } catch (cause) {
    try { tx.abort() } catch { /* Already closed. */ }
    if (cause instanceof DOMException) throw new Error('本机作品库操作失败，请检查浏览器存储空间后重试。', { cause })
    throw cause
  }
}

/**
 * Legacy libraries retired by OPS-050. They are read-only sources: the
 * unified library never creates, rewrites or deletes them.
 *
 * The migration marker stores a SIGNATURE of the legacy contents (row count
 * + newest timestamp) rather than a boolean. A work saved later — the old
 * tab writes its first work after the user already visited /create, or
 * the browser has no indexedDB.databases() — changes the signature and is
 * imported on the next listing. A boolean marker would hide it forever.
 */
const LEGACY_LIBRARIES = [
  { database: 'kidscoding-scratch-create', store: 'projects', marker: 'scratch-library-v1' },
  { database: LEGACY_FREE_DATABASE, store: 'projects', marker: 'free-create-v1' },
] as const

type LegacyRecord = {
  id: string
  name: string
  sb3: unknown
  savedAt?: unknown
  createdAt?: unknown
  updatedAt?: unknown
  revision?: unknown
}

/**
 * Open a database that is only READ, never created. IndexedDB has no
 * "open existing" call, so opening a missing database fires
 * `onupgradeneeded`; aborting that version-change transaction rolls the
 * creation back. A migration probe therefore never leaves an empty legacy
 * database behind (and cannot make "the old library exists" true itself).
 */
function openExisting(name: string) {
  return new Promise<IDBDatabase | null>((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return }
    const request = indexedDB.open(name)
    request.onupgradeneeded = () => {
      try { request.transaction?.abort() } catch { /* The transaction already closed. */ }
    }
    request.onerror = () => resolve(null)
    request.onsuccess = () => resolve(request.result)
  })
}

function legacyArchive(value: unknown): ArrayBuffer | null {
  if (value instanceof ArrayBuffer) return value.byteLength > 0 ? value : null
  if (ArrayBuffer.isView(value) && value.byteLength > 0) {
    return (value.buffer as ArrayBuffer).slice(value.byteOffset, value.byteOffset + value.byteLength)
  }
  return null
}

function legacyStamp(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function isLegacyRecord(value: unknown): value is LegacyRecord {
  if (!value || typeof value !== 'object') return false
  const work = value as Partial<LegacyRecord>
  return typeof work.id === 'string' && work.id.length > 0 &&
    typeof work.name === 'string' && legacyArchive(work.sb3) !== null
}

function normalizeLegacyWork(record: LegacyRecord, owner: string): StoredWork | null {
  const sb3 = legacyArchive(record.sb3)
  if (!sb3) return null
  const created = legacyStamp(record.createdAt) ?? legacyStamp(record.savedAt) ?? Date.now()
  const updated = legacyStamp(record.updatedAt) ?? legacyStamp(record.savedAt) ?? created
  const revision = typeof record.revision === 'number' && Number.isFinite(record.revision) && record.revision >= 0 ? record.revision : 0
  return {
    owner,
    id: record.id,
    name: legacyWorkName(record.name),
    language: 'scratch',
    sb3,
    createdAt: created,
    updatedAt: updated,
    revision,
  }
}

function legacySignature(records: unknown[]) {
  let newest = 0
  for (const record of records) {
    if (!record || typeof record !== 'object') continue
    for (const key of ['savedAt', 'createdAt', 'updatedAt'] as const) {
      const stamp = legacyStamp((record as Record<string, unknown>)[key])
      if (stamp !== null && stamp > newest) newest = stamp
    }
  }
  return `${records.length}:${newest}`
}

async function readLegacyRecords(library: (typeof LEGACY_LIBRARIES)[number]) {
  const db = await openExisting(library.database)
  if (!db) return null
  try {
    if (!db.objectStoreNames.contains(library.store)) return null
    return await transact<unknown[]>(db, library.store, 'readonly', (tx) => result(tx.objectStore(library.store).getAll()))
  } finally { db.close() }
}

/**
 * R4 exclusive claim for the pre-isolation guest archives (the two legacy
 * libraries plus unified rows still owned by the bare `guest`). The first
 * confirmed guest to list adopts them copy-only: copies land under that
 * guest, originals are never deleted, rewritten or renamed, and a second
 * guest on this browser gets nothing — the archives are not auto-copied to
 * every new visitor. A bare `guest` claim (pre-cookie sync) is upgraded by
 * the concrete `guest:<id>` that proves it, mirroring the classroom-draft
 * claim policy. Claim check, copy and stamp run in one readwrite
 * transaction, so two tabs racing as different guests cannot both claim.
 * Signed-in accounts never inherit guest archives.
 */
const CREATE_LEGACY_CLAIM_KEY = 'create-legacy-claim-v1'

/** Page-session hint per owner. Listing always rescans (`force`). */
const syncedOwners = new Set<string>()

function assertLibraryOwner(owner: string) {
  // Normal library access requires a concrete owner; the bare `guest`
  // string is only a historical claim/row value, never a caller identity.
  if (isKnownOwner(owner)) return
  throw new Error('请重新确认当前账号。')
}

/**
 * OPS-057-style deletion markers for migrated works, kept in `meta`
 * beside the claim stamp. Deleting a migrated work records the marker
 * and preserves the historical original; the forced legacy rescan on
 * listing and the old-bookmark adoption both honour it, so the work
 * cannot resurrect. Markers are owner-scoped: another owner's delete
 * never affects the claimant or the original.
 */
function legacyDeletedMarkerKey(owner: string, id: string) {
  return `create-legacy-deleted-v1:${owner}:${id}`
}

async function syncLegacyGuestLibraries(db: IDBDatabase, owner: string, force: boolean) {
  if (!isGuestOwner(owner)) return
  if (syncedOwners.has(owner) && !force) return
  try {
    const libraries = await Promise.all(LEGACY_LIBRARIES.map(async (library) => ({
      library,
      records: await readLegacyRecords(library),
    })))
    await transact(db, ['meta', STORE], 'readwrite', async (tx) => {
      const meta = tx.objectStore('meta')
      const store = tx.objectStore(STORE)
      const claim = await result<string | undefined>(meta.get(CREATE_LEGACY_CLAIM_KEY))
      if (claim && claim !== owner && claim !== 'guest') return
      let adopted = 0
      for (const { library, records } of libraries) {
        if (records === null) continue
        const works = records
          .map((record) => (isLegacyRecord(record) ? normalizeLegacyWork(record, owner) : null))
          .filter((work): work is StoredWork => work !== null)
        for (const work of works) {
          if (await result(store.get([work.owner, work.id]))) continue
          if (await result(meta.get(legacyDeletedMarkerKey(owner, work.id)))) continue
          store.put(work)
          adopted += 1
        }
        await result(meta.put(legacySignature(records), `${library.marker}:${owner}`))
      }
      if (owner !== 'guest') {
        const bareRows = await result<StoredWork[]>(store.index('owner').getAll('guest'))
        for (const row of bareRows) {
          if (await result(store.get([owner, row.id]))) continue
          if (await result(meta.get(legacyDeletedMarkerKey(owner, row.id)))) continue
          store.put({ ...row, owner })
          adopted += 1
        }
      }
      // Claim only when something was actually adopted (or already ours):
      // claiming an empty archive would block the guest who later finds
      // real legacy work written by an old tab.
      if (adopted > 0 || claim === owner) {
        await result(meta.put(owner, CREATE_LEGACY_CLAIM_KEY))
      }
    })
    syncedOwners.add(owner)
  } catch {
    // A failed scan never latches; the next listing retries.
  }
}

function legacyWorkName(name: string) {
  const clean = name.trim() || '未命名作品'
  return clean.length > MAX_NAME_LENGTH ? clean.slice(0, MAX_NAME_LENGTH) : clean
}

async function readLegacyFreeWork(id: string): Promise<LegacyRecord | null> {
  const db = await openExisting(LEGACY_FREE_DATABASE)
  if (!db) return null
  try {
    if (!db.objectStoreNames.contains('projects')) return null
    const work = await transact<unknown>(db, 'projects', 'readonly', (tx) => result(tx.objectStore('projects').get(id)))
    return isLegacyRecord(work) ? work : null
  } finally { db.close() }
}

/**
 * Adopt one work opened through an old /studio/scratch/free/<id> bookmark.
 * The bookmark goes through the SAME exclusive claim boundary as the
 * automatic legacy migration: only a concrete guest may adopt, the
 * claim check, copy and stamp run in one readwrite transaction (so
 * guests A and B racing the same bookmark cannot both copy it), a
 * signed-in account never inherits the guest archive through a
 * bookmark, and a work this owner already deleted stays deleted.
 * The historical original is never overwritten or removed.
 */
export async function adoptLegacyFreeCreateWork(owner: string, legacyId: string): Promise<WorkSummary | null> {
  assertLibraryOwner(owner)
  const db = await open(DATABASE, (database) => {
    database.createObjectStore(STORE, { keyPath: ['owner', 'id'] }).createIndex('owner', 'owner')
    database.createObjectStore('meta')
  })
  try {
    const existing = await transact<StoredWork | undefined>(db, STORE, 'readonly', (tx) => result(tx.objectStore(STORE).get([owner, legacyId])))
    if (existing) return summary(existing)
  } finally { db.close() }

  if (!isConcreteGuestOwner(owner)) return null
  const work = await readLegacyFreeWork(legacyId)
  if (!work) return null
  const sb3 = legacyArchive(work.sb3)
  if (!sb3) return null

  const target = await open(DATABASE, (database) => {
    database.createObjectStore(STORE, { keyPath: ['owner', 'id'] }).createIndex('owner', 'owner')
    database.createObjectStore('meta')
  })
  try {
    return await transact<WorkSummary | null>(target, ['meta', STORE], 'readwrite', async (tx) => {
      const meta = tx.objectStore('meta')
      const store = tx.objectStore(STORE)
      const again: StoredWork | undefined = await result(store.get([owner, legacyId]))
      if (again) return summary(again)
      if (await result(meta.get(legacyDeletedMarkerKey(owner, legacyId)))) return null
      const claim = await result<string | undefined>(meta.get(CREATE_LEGACY_CLAIM_KEY))
      if (claim && claim !== owner && claim !== 'guest') return null
      const stamp = legacyStamp(work.savedAt) ?? Date.now()
      const adopted: StoredWork = {
        owner,
        id: work.id,
        name: legacyWorkName(work.name),
        language: 'scratch',
        sb3,
        createdAt: stamp,
        updatedAt: stamp,
        revision: 0,
      }
      await result(store.add(adopted))
      // Stamp the exclusive claim in the same transaction; if this
      // write fails the transaction aborts and no copy is released.
      await result(meta.put(owner, CREATE_LEGACY_CLAIM_KEY))
      return summary(adopted)
    })
  } finally { target.close() }
}

export function workLibrary(owner: string) {
  assertLibraryOwner(owner)

  async function withStore<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => Promise<T>, forceSync = false) {
    const db = await open(DATABASE, (database) => {
      database.createObjectStore(STORE, { keyPath: ['owner', 'id'] }).createIndex('owner', 'owner')
      database.createObjectStore('meta')
    })
    try {
      if (isGuestOwner(owner)) await syncLegacyGuestLibraries(db, owner, forceSync)
      return await transact(db, STORE, mode, (tx) => act(tx.objectStore(STORE)))
    } finally { db.close() }
  }

  function change<T>(id: string, act: (work: StoredWork, store: IDBObjectStore) => Promise<T>) {
    return withStore('readwrite', async (store) => {
      const work: StoredWork | undefined = await result(store.get([owner, id]))
      if (!work) throw new Error('当前本机作品库中找不到此作品。它可能已被删除。')
      return act(work, store)
    })
  }

  return {
    // A listing is the moment the user looks at their works: always rescan
    // the legacy libraries so a work saved after the first render appears.
    list: () => withStore('readonly', (store) => new Promise<WorkSummary[]>((resolve, reject) => {
      const items: WorkSummary[] = []
      const request = store.index('owner').openCursor(owner)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const cursor = request.result
        if (!cursor) { resolve(items.sort((a, b) => b.updatedAt - a.updatedAt)); return }
        items.push(summary(cursor.value))
        cursor.continue()
      }
    }), true),
    open: (id: string, language: WorkLanguage) => withStore('readonly', async (store) => {
      const work: StoredWork | undefined = await result(store.get([owner, id]))
      return work?.language === language ? work : null
    }),
    create: (name: string, data: WorkData) => withStore('readwrite', async (store) => {
      validateData(data)
      const work = newWork(owner, workName(name), data)
      await result(store.add(work))
      return summary(work)
    }),
    save: (id: string, revision: number, data: WorkData) => change(id, async (current, store) => {
      validateData(data)
      if (current.language !== data.language) throw new Error('作品语言不匹配。')
      if (current.revision !== revision) throw new Error('另一窗口已保存。请先导出当前编辑的版本，再从作品列表重新打开。')
      const work = { ...current, ...data, revision: revision + 1, updatedAt: Date.now() }
      await result(store.put(work))
      return summary(work)
    }),
    rename: (id: string, name: string) => change(id, async (work, store) => {
      await result(store.put({ ...work, name: workName(name), updatedAt: Date.now() }))
    }),
    copy: (id: string) => change(id, async (current, store) => {
      const data: WorkData = current.language === 'scratch' ? { language: 'scratch', sb3: current.sb3 } : { language: 'python', source: current.source }
      const copy = newWork(owner, current.name.slice(0, MAX_NAME_LENGTH - 3) + ' 副本', data)
      await result(store.add(copy))
      return summary(copy)
    }),
    delete: async (id: string) => {
      const db = await open(DATABASE, (database) => {
        database.createObjectStore(STORE, { keyPath: ['owner', 'id'] }).createIndex('owner', 'owner')
        database.createObjectStore('meta')
      })
      try {
        if (isGuestOwner(owner)) await syncLegacyGuestLibraries(db, owner, false)
        await transact(db, ['meta', STORE], 'readwrite', async (tx) => {
          const store = tx.objectStore(STORE)
          const work: StoredWork | undefined = await result(store.get([owner, id]))
          if (!work) throw new Error('当前本机作品库中找不到此作品。它可能已被删除。')
          await result(store.delete([owner, id]))
          // Record the deletion so the forced legacy rescan on the next
          // listing (and any old bookmark) cannot resurrect a migrated
          // work. The historical original is preserved.
          await result(tx.objectStore('meta').put(new Date().toISOString(), legacyDeletedMarkerKey(owner, id)))
        })
      } finally { db.close() }
    },
  }
}

function summary({ id, name, language, createdAt, updatedAt, revision }: StoredWork): WorkSummary {
  return { id, name, language, createdAt, updatedAt, revision }
}

function workName(name: string) {
  const clean = name.trim()
  if (!clean || clean.length > MAX_NAME_LENGTH) throw new Error('请输入 1 到 60 个字符的作品名称。')
  return clean
}

/**
 * crypto.randomUUID only exists in secure contexts (https / localhost);
 * on a plain-http origin (e.g. a bare-IP entry) or an old browser it is
 * undefined and creating a work throws. getRandomValues has no such
 * restriction, so fall back to building an RFC 4122 version-4 UUID from it.
 */
export function newWorkId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function newWork(owner: string, name: string, data: WorkData): StoredWork {
  const now = Date.now()
  return { ...data, owner, id: newWorkId(), name, createdAt: now, updatedAt: now, revision: 0 }
}

export function validateData(data: WorkData) {
  if (data.language === 'python' && new TextEncoder().encode(data.source).byteLength > MAX_PYTHON_BYTES) {
    throw new Error('Python 文件超过 128 KB。请缩短代码后重试。')
  }
  if (data.language === 'scratch' && (!data.sb3.byteLength || data.sb3.byteLength > MAX_PROJECT_BYTES)) {
    throw new Error('作品为空或超过本工作台支持的大小（约 3.75 MB）。')
  }
}
