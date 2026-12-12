// Stores genuine Scratch VM .sb3 bytes per G2 lesson in this browser's IndexedDB.
// Separate database from the G3 meteor lab; never uploads, never a verified grade.
import { claimLegacyDraftsExclusive, isConcreteGuestOwner, isKnownOwner } from '@/features/lessons/legacy-draft-claim'

const DATABASE = 'kidscoding-scratch-g2-v1'
const STORE = 'projects'
const LIMIT = 5_000_000

export function isG2Archive(value: unknown): value is ArrayBuffer {
  if (!(value instanceof ArrayBuffer) || value.byteLength < 300 || value.byteLength > LIMIT) return false
  const header = new Uint8Array(value, 0, 2)
  return header[0] === 0x50 && header[1] === 0x4b
}

/** Decode a checked-in base64 sample (.sb3.b64) back into the original .sb3 zip bytes. */
export function decodeSampleArchive(text: string): ArrayBuffer {
  const clean = text.replace(/\s+/g, '')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) throw new Error('课程示例编码无效')
  const binary = atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  if (!isG2Archive(bytes.buffer)) throw new Error('课程示例不是有效的 Scratch 项目')
  return bytes.buffer
}

export function isG2LessonKey(lessonId: string): boolean {
  return /^G2-U\d-L\d{2}$/.test(lessonId)
}

/**
 * Practice drafts use `<lessonId>-<kind>` so a post-lesson exercise never
 * overwrites the classroom draft. The VM still loads the real lesson sample.
 */
export function isG2DraftKey(key: string): boolean {
  return /^G2-U\d-L\d{2}(?:-(?:basic|advanced|creative|project))?$/.test(key)
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('浏览器不支持 IndexedDB')); return }
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('本机数据库打开失败'))
    request.onblocked = () => reject(new Error('本机数据库被其他页面占用'))
  })
}

function assertKnownOwner(owner: string | null | undefined): asserts owner is string {
  if (!isKnownOwner(owner)) throw new Error('当前账号无法确认，无法读写本机草稿。')
}

/**
 * OPS-057-style deletion marker for the legacy fallback, stored beside
 * the drafts under a key no lesson draft can collide with. Deleting a
 * migrated draft records the marker and preserves the historical
 * original; saving new work clears it.
 */
function deletedMarkerKey(owner: string, lessonId: string): [string, string] {
  return [owner, `deleted-v1:${lessonId}`]
}

async function hasDeletedMarker(db: IDBDatabase, owner: string, lessonId: string): Promise<boolean> {
  return await new Promise((resolve) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(deletedMarkerKey(owner, lessonId))
    req.onsuccess = () => resolve(req.result !== undefined)
    // Marker read error is not "no marker": fail closed so a deleted
    // migrated draft can never resurrect through a storage fault
    // (same rule as isLegacyDeleted). The historical original stays.
    req.onerror = () => resolve(true)
  })
}

async function readArchive(db: IDBDatabase, key: IDBValidKey): Promise<ArrayBuffer | null> {
  return await new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
    req.onsuccess = () => {
      const candidate: unknown = req.result?.archive
      resolve(isG2Archive(candidate) ? candidate : null)
    }
    req.onerror = () => reject(req.error ?? new Error('草稿读取失败'))
  })
}

export async function readG2Draft(
  owner: string | null | undefined,
  lessonId: string,
): Promise<ArrayBuffer | null> {
  assertKnownOwner(owner)
  if (!isG2DraftKey(lessonId)) return null
  const db = await database()
  try {
    const scoped = await readArchive(db, [owner, lessonId])
    if (scoped) return scoped
    if (!isConcreteGuestOwner(owner)) return null
    if (await hasDeletedMarker(db, owner, lessonId)) return null
    const legacy = await readArchive(db, lessonId)
    if (!legacy) return null
    // Exclusive legacy claim for the historical ownerless key, confirmed
    // under a cross-tab lock before the archive is released: a racing
    // guest or a failed stamp write means the archive stays unread.
    // The original record is preserved.
    if (!(await claimLegacyDraftsExclusive(owner))) return null
    return legacy
  } finally { db.close() }
}

export async function saveG2Draft(
  owner: string | null | undefined,
  lessonId: string,
  archive: ArrayBuffer,
): Promise<void> {
  assertKnownOwner(owner)
  if (!isG2DraftKey(lessonId)) throw new Error('课程或练习编号无效')
  if (!isG2Archive(archive)) throw new Error('不是有效的 Scratch 项目文件')
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      // Blocked/aborted writes reject with a friendly message, never an
      // uncaught handler exception or a raw browser DOMException.
      tx.onerror = () => reject(new Error('本机保存失败，请重试。'))
      tx.onabort = () => reject(new Error('本机保存失败，请重试。'))
      try {
        tx.objectStore(STORE).put({archive, savedAt: new Date().toISOString()}, [owner, lessonId])
        // Saving new work lifts this owner's deletion marker.
        tx.objectStore(STORE).delete(deletedMarkerKey(owner, lessonId))
      } catch {
        reject(new Error('本机保存失败，请重试。'))
      }
    })
  } finally { db.close() }
}

export async function removeG2Draft(owner: string | null | undefined, lessonId: string): Promise<void> {
  assertKnownOwner(owner)
  if (!isG2DraftKey(lessonId)) return
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(new Error('删除本机草稿失败，请重试。'))
      tx.onabort = () => reject(new Error('删除本机草稿失败，请重试。'))
      try {
        tx.objectStore(STORE).delete([owner, lessonId])
        // Explicit delete records an owner-scoped deletion marker so the
        // legacy fallback cannot resurrect the draft. The historical
        // original is preserved untouched; another owner's draft and
        // marker are never touched; claim/migration itself never deletes.
        tx.objectStore(STORE).put({ deletedAt: new Date().toISOString() }, deletedMarkerKey(owner, lessonId))
      } catch {
        reject(new Error('删除本机草稿失败，请重试。'))
      }
    })
  } finally { db.close() }
}
