import { claimLegacyDraftsExclusive, isKnownOwner } from '../legacy-draft-claim'

/** R4: storage-layer identity check — unknown/empty owners never read or write. */
function assertKnownOwner(owner: string) {
  if (!isKnownOwner(owner)) throw new Error('当前账号无法确认，无法读写本机作品。')
}

type ScratchCourseProject = {
  archive: ArrayBuffer
  stepIndex: number
  observed: boolean
  achievementEarned: boolean
  verified: boolean
  revision: number
}

type PreviousCourseProject = Omit<ScratchCourseProject, 'achievementEarned' | 'verified'> & { finished: boolean }

export function restoreCourseProject(project: ScratchCourseProject | PreviousCourseProject | undefined) {
  if (!project || !('finished' in project)) return project
  const { finished, ...draft } = project
  return { ...draft, achievementEarned: finished, verified: false }
}

const DATABASE = 'kidscoding-scratch-course-projects'
const STORE = 'projects'

async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(DATABASE, 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('本机作品库正在被其他窗口占用。'))
  })
}

async function getRecord(db: IDBDatabase, key: IDBValidKey) {
  return new Promise<unknown>((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function loadCourseProject(owner: string, lessonId: string) {
  assertKnownOwner(owner)
  const db = await database()
  try {
    const own = await getRecord(db, [owner, lessonId])
    if (own !== undefined) {
      return restoreCourseProject(own as ScratchCourseProject | PreviousCourseProject)
    }
    // Historical bare-`guest` composite key (pre-cookie): released only
    // through the exclusive claim, original preserved; a deletion marker
    // from this owner blocks resurrection.
    if ((await getRecord(db, [owner, `deleted-v1:${lessonId}`])) !== undefined) return undefined
    const bare = await getRecord(db, ['guest', lessonId])
    if (bare === undefined) return undefined
    if (!(await claimLegacyDraftsExclusive(owner))) return undefined
    // Materialise the claimed archive into the owner's namespace,
    // preserving its revision (same pattern as the create library):
    // the editor saves with the restored revision, and the save-side
    // optimistic check compares against the owner's own record — with
    // no owner record it would compare against 0 and every first save
    // of a restored archive would conflict forever. The historical
    // original is preserved untouched; `add` keeps a racing tab's
    // newer owner record authoritative.
    const restored = restoreCourseProject(bare as ScratchCourseProject | PreviousCourseProject)
    const materialised = { ...restored, revision: restored?.revision ?? 0 }
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => resolve()
      tx.onerror = () => resolve()
      try {
        tx.objectStore(STORE).add(materialised, [owner, lessonId])
      } catch {
        resolve()
      }
    })
    const ownAfter = await getRecord(db, [owner, lessonId])
    // Materialisation failed (no owner record landed): fail closed
    // rather than hand back a revision the first save cannot match.
    if (ownAfter === undefined) return undefined
    return restoreCourseProject(ownAfter as ScratchCourseProject | PreviousCourseProject)
  } finally {
    db.close()
  }
}

export async function saveCourseProject(owner: string, lessonId: string, next: ScratchCourseProject) {
  assertKnownOwner(owner)
  const db = await database()
  try {
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      const key = [owner, lessonId]
      const request = store.get(key)
      let conflict = false
      const revision = next.revision + 1
      request.onsuccess = () => {
        try {
          if ((request.result?.revision ?? 0) !== next.revision) {
            conflict = true
            tx.abort()
            return
          }
          store.put({ ...next, revision }, key)
          store.delete([owner, `deleted-v1:${lessonId}`])
        } catch {
          // A blocked/aborted write must surface as a friendly rejection,
          // never as an uncaught exception inside the IDB event handler
          // (which also poisons tx.error with an English browser message).
          reject(new Error('操作失败，请重试。'))
        }
      }
      tx.oncomplete = () => resolve(revision)
      tx.onabort = () => reject(conflict
        ? new Error('另一个页面已保存较新版本。请先导出这一份，再打开最新草稿。')
        : new Error('操作失败，请重试。'))
    })
  } finally {
    db.close()
  }
}

/** Remove only the practice archive; classroom keys use a different lessonId and are untouched. */
export async function removeCourseProject(owner: string, lessonId: string) {
  assertKnownOwner(owner)
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(new Error('操作失败，请重试。'))
      tx.onabort = () => reject(new Error('操作失败，请重试。'))
      try {
        tx.objectStore(STORE).delete([owner, lessonId])
        // Deletion marker (OPS-057 pattern): the historical bare-guest
        // original is preserved but never resurrects for this owner.
        tx.objectStore(STORE).put({ deletedAt: Date.now() }, [owner, `deleted-v1:${lessonId}`])
      } catch {
        reject(new Error('操作失败，请重试。'))
      }
    })
  } finally {
    db.close()
  }
}
