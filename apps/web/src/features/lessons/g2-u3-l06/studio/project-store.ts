/**
 * OPS-075：L06 课堂在本机的作品存储（IndexedDB，每关一份）。
 *
 * 机制与 L02（OPS-042）的 project-store 相同（打开库 → 一次读
 * 写事务 → 写完读回校验字节数），不另造一套；只是数据库与键
 * 按本课隔离：key 是 [owner, 关卡 id]，另存一条 meta 记录上次
 * 停在哪一关（key 是 [owner, 'meta:lastLevel']）。
 *
 * 用户隔离（#629 HOLD 收口 1 同款，复用现有身份机制，不另发明）：
 * - owner 来自仓库唯一的身份来源 `currentLessonDraftOwner()`：
 *   登录账号是 `user:<supabase id>`，未登录访客是
 *   `guest:<kc_guest_id>` 或裸 `guest`（没有访客 cookie 时）；
 *   页面经 `useResolvedDraftOwner()` 解析，未确认（null）时不读不写。
 * - 键按 owner 隔离（与 golden-scratch course-project-store 的
 *   [owner, lessonId] 复合键同款）：A 账号的存档对 B 不可见，
 *   lastLevel 也按 owner 分开记。
 * - 未确认身份（owner 不是 `isKnownOwner` 认的串）时所有读写
 *   直接抛错，绝不读默认存档、绝不回退到别人名下的数据。
 * - 已知局限（现有机制本身的问题，不在本 PR 改）：没有访客
 *   cookie 时 owner 是裸 `guest`，多个未登录访客共用同一个
 *   guest 命名空间——这是全站草稿（grid、launch、classroom-entry）
 *   共用的既有行为，改动须 duan 另定（R4 未决）。
 *
 * 读取区分（#629 HOLD 收口 2 同款）：确实不存在返回 null（调用方按既有
 * “无存档”流程载入初始作品）；读取异常（IndexedDB 报错、记录
 * 损坏）一律抛错，调用方进 fail-closed，不载入初始作品、不放行
 * 保存。存储失败（配额、私密模式、数据库损坏）一律向上抛错，
 * 由页面的保存状态机如实显示“未能保存”，不静默吞掉。
 *
 * 注意：这里存的是孩子当前作品的 .sb3 字节，不做任何教学判定。
 */

import { claimLegacyDraftsExclusive, isKnownOwner } from '@/features/lessons/legacy-draft-claim'

import type { LevelId } from '../params'

const DB_NAME = 'kidscoding-g2-u3-l06'
const STORE_NAME = 'projects'
const META_KEY = 'meta:lastLevel'

export type StoredProject = {
  bytes: ArrayBuffer
  savedAt: number
}

function assertKnownOwner(owner: string): void {
  if (!isKnownOwner(owner)) {
    throw new Error('当前账号无法确认，无法读写本机作品。')
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('打开本机作品库失败'))
  })
}

function run<T>(
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode)
        const request = op(tx.objectStore(STORE_NAME))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () =>
          reject(request.error ?? new Error('本机作品库操作失败'))
        tx.oncomplete = () => db.close()
        tx.onerror = () =>
          reject(tx.error ?? new Error('本机作品库操作失败'))
      }),
  )
}

/** 保存一关的作品；写完读回校验字节数，不一致就抛错。 */
export async function saveLevelProject(
  owner: string,
  levelId: LevelId,
  bytes: ArrayBuffer,
): Promise<StoredProject> {
  assertKnownOwner(owner)
  const savedAt = Date.now()
  await run('readwrite', (store) =>
    store.put({ bytes, savedAt }, [owner, levelId]),
  )
  const readBack = await loadLevelProject(owner, levelId)
  if (!readBack || readBack.bytes.byteLength !== bytes.byteLength) {
    throw new Error('保存后读回校验失败，作品可能没有存好')
  }
  return readBack
}

/**
 * 读取一关已保存的作品。
 * - 确实不存在 → null（调用方按“无存档”走，载入初始作品）；
 * - 读取异常（库报错、记录损坏）→ 抛错，调用方进 fail-closed。
 */
export async function loadLevelProject(
  owner: string,
  levelId: LevelId,
): Promise<StoredProject | null> {
  assertKnownOwner(owner)
  let record = await run('readonly', (store) =>
    store.get([owner, levelId]),
  )
  if (record === undefined) {
    // Historical bare-`guest` composite key (pre-cookie): released only
    // through the exclusive claim, original preserved.
    const bare = await run('readonly', (store) => store.get(['guest', levelId]))
    if (bare === undefined) return null
    if (!(await claimLegacyDraftsExclusive(owner))) return null
    record = bare
  }
  if (
    !record ||
    typeof record !== 'object' ||
    !(record.bytes instanceof ArrayBuffer)
  ) {
    throw new Error('本机存档损坏，无法读取')
  }
  return record as StoredProject
}

/** 记住上次停在哪一关（恢复时回到那一关），按 owner 分开记。 */
export async function saveLastLevel(
  owner: string,
  levelId: LevelId,
): Promise<void> {
  assertKnownOwner(owner)
  await run('readwrite', (store) => store.put(levelId, [owner, META_KEY]))
}

/**
 * 读上次停在哪一关。确实没有记录 → null；记录损坏 → 抛错
 * （调用方进 fail-closed，不按“无记录”回第一关）。
 */
export async function loadLastLevel(owner: string): Promise<LevelId | null> {
  assertKnownOwner(owner)
  let value = await run('readonly', (store) =>
    store.get([owner, META_KEY]),
  )
  if (value === undefined) {
    const bare = await run('readonly', (store) => store.get(['guest', META_KEY]))
    if (bare === undefined) return null
    if (!(await claimLegacyDraftsExclusive(owner))) return null
    value = bare
  }
  if (typeof value !== 'string') {
    throw new Error('本机上次关卡记录损坏，无法读取')
  }
  return value as LevelId
}
