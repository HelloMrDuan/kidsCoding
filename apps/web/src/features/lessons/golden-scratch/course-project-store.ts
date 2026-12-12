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
  /**
   * OPS-082 P1-03 发布边界标记：检查持久化时先写 false，最终身份
   * 确认后的发布阶段才登记完成并写 true。历史扫描跳过显式 false，
   * 不绕过尚未发布的判定；旧记录无此字段，按历史完成识别。
   */
  completionPublished?: boolean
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
    // Recheck the deletion marker and the owner record INSIDE the
    // materialisation transaction: a concurrent delete (scoped record
    // removed + marker written, one transaction) either commits before
    // this transaction — the marker recheck then stops the add, so the
    // deleted work cannot resurrect — or after it, in which case the
    // delete removes the materialised record and marks it. A racing
    // tab's owner record stays authoritative.
    const outcome = await new Promise<
      | { status: 'deleted' }
      | { status: 'existing'; record: unknown }
      | { status: 'materialised' }
    >((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      let settled: { status: 'deleted' } | { status: 'existing'; record: unknown } | { status: 'materialised' } =
        { status: 'materialised' }
      tx.oncomplete = () => resolve(settled)
      tx.onabort = () => reject(new Error('本机作品恢复失败，请刷新页面重试。'))
      tx.onerror = () => reject(new Error('本机作品恢复失败，请刷新页面重试。'))
      try {
        const markerRequest = store.get([owner, `deleted-v1:${lessonId}`])
        markerRequest.onsuccess = () => {
          if (markerRequest.result !== undefined) {
            settled = { status: 'deleted' }
            return
          }
          const ownRequest = store.get([owner, lessonId])
          ownRequest.onsuccess = () => {
            if (ownRequest.result !== undefined) {
              settled = { status: 'existing', record: ownRequest.result }
              return
            }
            store.add(materialised, [owner, lessonId])
          }
        }
      } catch {
        reject(new Error('本机作品恢复失败，请刷新页面重试。'))
      }
    })
    if (outcome.status === 'deleted') return undefined
    if (outcome.status === 'existing') {
      return restoreCourseProject(outcome.record as ScratchCourseProject | PreviousCourseProject)
    }
    const ownAfter = await getRecord(db, [owner, lessonId])
    // Materialisation claimed success but no owner record landed:
    // surface the failure instead of returning undefined, which the
    // editor would read as "no saved work" and load the starter over
    // a real archive (and hand back a revision no save can match).
    if (ownAfter === undefined) throw new Error('本机作品恢复失败，请刷新页面重试。')
    return restoreCourseProject(ownAfter as ScratchCourseProject | PreviousCourseProject)
  } finally {
    db.close()
  }
}

export async function saveCourseProject(owner: string, lessonId: string, next: ScratchCourseProject) {
  assertKnownOwner(owner)
  const db = await database()
  let savedRevision: number
  try {
    savedRevision = await new Promise<number>((resolve, reject) => {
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
          // OPS-082 HOLD 收口 1：未发布标记生命周期——普通保存/导入/
          // 后续编辑不带标记时保留既有标记，completionPublished:false
          // 不得被覆盖丢失（否则历史扫描会把未发布判定升级为完成）；
          // 只有发布阶段显式写 true（或新判定显式写 false）才改变它。
          const existing = request.result as ScratchCourseProject | undefined
          const completionPublished = next.completionPublished ?? existing?.completionPublished
          store.put({
            ...next, revision,
            ...(completionPublished !== undefined ? { completionPublished } : {}),
          }, key)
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
  // OPS-082 P1-03: 完成登记不在保存层发生——保存后身份核验未通过时
  // 判定尚未发布，登记必须等编辑器最终身份确认后的发布阶段。
  return savedRevision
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
