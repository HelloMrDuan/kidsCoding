/**
 * G2-U4 草稿库：按 owner + 课程 + 关卡隔离，存在本机 IndexedDB。
 * 同一账号的不同孩子、不同课程、不同关卡互不覆盖；换设备不会同步。
 */

import { claimLegacyDraftsExclusive, isKnownOwner } from '../../legacy-draft-claim'

/** R4: storage-layer identity check — unknown/empty owners never read or write. */
function assertKnownOwner(owner: string) {
  if (!isKnownOwner(owner)) throw new Error('当前账号无法确认，无法读写本机草稿。')
}

export type U4LevelDraft = {
  archive: ArrayBuffer
  updatedAt: number
  passedAt: number | null
  form: Record<string, string>
}

export type U4CourseDraft = {
  lastLevel: string
  levels: Record<string, U4LevelDraft>
  revision: number
}

const DATABASE = 'kidscoding-g2-u4-course'
const STORE = 'courses'

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DATABASE, 1)
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE)
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('本机课程草稿库正在被其他窗口占用。'))
  })
}

async function getRecord(db: IDBDatabase, key: IDBValidKey) {
  return new Promise<unknown>((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function loadCourseDraft(owner: string, lessonId: string): Promise<U4CourseDraft | undefined> {
  assertKnownOwner(owner)
  const db = await database()
  try {
    const own = await getRecord(db, [owner, lessonId])
    if (own !== undefined) return own as U4CourseDraft
    // Historical bare-`guest` composite key (pre-cookie): released only
    // through the exclusive claim, original preserved.
    const bare = await getRecord(db, ['guest', lessonId])
    if (bare === undefined) return undefined
    if (!(await claimLegacyDraftsExclusive(owner))) return undefined
    // Materialise the claimed draft into the owner's namespace,
    // preserving its revision: the page saves with the restored
    // revision as baseRevision, and the save-side optimistic check
    // compares against the owner's own record — with no owner record
    // it would compare against 0 and the first save would always
    // conflict. Original preserved; `add` keeps a racing tab's newer
    // owner record authoritative.
    const materialised: U4CourseDraft = { ...(bare as U4CourseDraft), revision: (bare as U4CourseDraft).revision ?? 0 }
    // Recheck the owner record inside the materialisation transaction
    // so a racing tab's newer record stays authoritative, and surface
    // a failed materialisation as an error: returning undefined would
    // be read as "no saved draft" and load the starter over a real
    // archive.
    const existing = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      let found: unknown
      tx.oncomplete = () => resolve(found)
      tx.onabort = () => reject(new Error('本机草稿恢复失败，请刷新页面重试。'))
      tx.onerror = () => reject(new Error('本机草稿恢复失败，请刷新页面重试。'))
      try {
        const ownRequest = store.get([owner, lessonId])
        ownRequest.onsuccess = () => {
          if (ownRequest.result !== undefined) {
            found = ownRequest.result
            return
          }
          store.add(materialised, [owner, lessonId])
        }
      } catch {
        reject(new Error('本机草稿恢复失败，请刷新页面重试。'))
      }
    })
    if (existing !== undefined) return existing as U4CourseDraft
    const ownAfter = await getRecord(db, [owner, lessonId])
    if (ownAfter === undefined) throw new Error('本机草稿恢复失败，请刷新页面重试。')
    return ownAfter as U4CourseDraft
  } finally {
    db.close()
  }
}

/**
 * 保存整份课程草稿。`baseRevision` 是页面读到的版本号；有人在别处
 * 先保存时抛错，绝不静默覆盖。
 */
export async function saveCourseDraft(
  owner: string,
  lessonId: string,
  draft: U4CourseDraft,
  baseRevision: number,
): Promise<number> {
  assertKnownOwner(owner)
  const db = await database()
  try {
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      const key = [owner, lessonId]
      const request = store.get(key)
      let conflict = false
      const revision = baseRevision + 1
      request.onsuccess = () => {
        const current = request.result as U4CourseDraft | undefined
        if ((current?.revision ?? 0) !== baseRevision) {
          conflict = true
          tx.abort()
          return
        }
        store.put({ ...draft, revision }, key)
      }
      tx.oncomplete = () => resolve(revision)
      tx.onabort = () =>
        reject(
          conflict
            ? new Error('另一个页面已经保存了更新的草稿。请先导出这一份，再打开最新草稿。')
            : tx.error,
        )
    })
  } finally {
    db.close()
  }
}

export function mergeLevel(
  draft: U4CourseDraft | undefined,
  levelId: string,
  level: U4LevelDraft,
): U4CourseDraft {
  return {
    revision: draft?.revision ?? 0,
    lastLevel: levelId,
    levels: { ...(draft?.levels ?? {}), [levelId]: level },
  }
}
