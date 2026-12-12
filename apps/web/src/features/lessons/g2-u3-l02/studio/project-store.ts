/**
 * OPS-081：L02 课堂在本机的作品存储（IndexedDB，每关一份）。
 *
 * 机制与 L03（OPS-072）的 project-store 相同（打开库 → 一次读
 * 写事务 → 写完读回校验字节数），不另造一套；只是数据库与键
 * 按本课隔离：key 是 [owner, 关卡 id]，另存一条 meta 记录上次
 * 停在哪一关（key 是 [owner, 'meta:lastLevel']）。
 *
 * 用户隔离（HOLD 收口 1，复用现有身份机制，不另发明）：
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
 * 读取区分（HOLD 收口 2）：确实不存在返回 null（调用方按既有
 * “无存档”流程载入初始作品）；读取异常（IndexedDB 报错、记录
 * 损坏）一律抛错，调用方进 fail-closed，不载入初始作品、不放行
 * 保存。存储失败（配额、私密模式、数据库损坏）一律向上抛错，
 * 由页面的保存状态机如实显示“未能保存”，不静默吞掉。
 *
 * 历史作品（#637 HOLD，ChatGPT 增量复审）：改复合键之前写入的
 * 旧存档用裸关卡 id 作键（与新键 [owner, 关卡 id] 共存于同一库，
 * 键类型不同永不冲突），新读路径读不到它们。本文件只补三件事，
 * 不做破坏性迁移：
 * - `listLegacyLevelArchives`：只列出旧单键存档（关卡 id + 保存
 *   时间），只读不写；须确认身份且可认领旧访客存档才能查（登录
 *   账号、已被另一访客认领时拒绝，见 legacy-draft-claim.ts 共享
 *   原则），损坏的旧记录不列入（认领/导出时读到它会抛错，不冒充
 *   可用）；列出 ≥1 份时盖认领戳（classroom-entry 同款
 *   stamp-on-read），旧记录本身不动；
 * - `loadLegacyLevelProject`：按裸键读一份旧存档；须传 owner，
 *   归属门与 list 相同；不存在返回 null，记录损坏抛错。读本身
 *   不认领、不写新键；
 * - `claimLegacyLevelProject`：把一份旧存档复制到当前账号的新
 *   键（一次 readwrite 事务里 store.add 原子写入，键已存在时
 *   ConstraintError 原子拒绝、不覆盖；再读回校验字节数），旧记
 *   录原样保留、不删除；目标关已有保存作品时拒绝认领（不覆
 *   盖）；无旧存档时抛错。认领须由用户在页面上明确点两次确认，
 *   绝不自动划归。
 * 旧 `meta:lastLevel` 裸键（上次关卡）不动：它只是一个指针，不
 * 影响旧作品本身的找回，认领后由页面正常流程重记新键。
 *
 * 注意：这里存的是孩子当前作品的 .sb3 字节，不做任何教学判定。
 */

import {
  claimLegacyDraftsExclusive,
  isKnownOwner,
  legacyDraftClaimable,
  readLegacyDraftClaim,
} from '@/features/lessons/legacy-draft-claim'

import { L02_LEVEL_ORDER, type LevelId } from '../params'

const DB_NAME = 'kidscoding-g2-u3-l02'
const STORE_NAME = 'projects'
const META_KEY = 'meta:lastLevel'

export type StoredProject = {
  bytes: ArrayBuffer
  savedAt: number
}

/** 一份旧单键存档的清单项（只含关卡与保存时间，不含作品字节）。 */
export type LegacyLevelArchive = {
  levelId: LevelId
  savedAt: number
}

function assertKnownOwner(owner: string): void {
  if (!isKnownOwner(owner)) {
    throw new Error('当前账号无法确认，无法读写本机作品。')
  }
}

/**
 * 旧存档归属门（#637 增量复审 fix 3，继承 legacy-draft-claim.ts 的
 * 共享原则）：旧单键存档无归属，不代表所有账号共有——只有未登录
 * 访客（且未被另一访客认领）能读/认领；登录账号 user:<id> 绝不
 * 能下载或认领旧访客作品；身份未确认读不到任何东西。
 * node 环境没有 window 时 readLegacyDraftClaim() 返回 null，未盖
 * 戳的访客仍可认领、登录账号仍被拒，不依赖 window 存在。
 */
function assertLegacyClaimable(owner: string): void {
  if (!legacyDraftClaimable(owner, readLegacyDraftClaim())) {
    throw new Error('当前账号不能读取旧版访客存档。')
  }
}

/** IndexedDB add 键已存在时报的 ConstraintError（原子拒绝的信号）。 */
function isConstraintError(error: unknown): boolean {
  return (
    !!error &&
    typeof error === 'object' &&
    (error as { name?: unknown }).name === 'ConstraintError'
  )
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
        // 事务中止（例如 add 键已存在）时 oncomplete 不触发：连接也
        // 要关掉，否则之后删库/开库会被挂起的连接一直拦住（fake-indexeddb
        // 与真实浏览器同款语义）。close() 是幂等的。
        tx.onabort = () => db.close()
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

/* ---------- 历史作品：旧单键存档的安全恢复 / 导出（#637 HOLD） ---------- */

function isLegacyLevelKey(key: unknown): key is LevelId {
  return (
    typeof key === 'string' &&
    (L02_LEVEL_ORDER as readonly string[]).includes(key)
  )
}

function isStoredProject(record: unknown): record is StoredProject {
  return (
    !!record &&
    typeof record === 'object' &&
    (record as StoredProject).bytes instanceof ArrayBuffer &&
    typeof (record as StoredProject).savedAt === 'number'
  )
}

/**
 * 列出旧单键存档（改复合键之前写入的、键为裸关卡 id 的记录）。
 * 只读不写，不认领、不删除。须确认身份且可认领旧访客存档才能
 * 查（登录账号、已被另一访客认领时拒绝；未确认抛错）。损坏的
 * 旧记录不列入清单（用户点认领/导出时读到它会抛错，不冒充可
 * 用）；旧 `meta:lastLevel` 裸键与新复合键记录也不列入。按关卡
 * 顺序返回。列出 ≥1 份时盖认领戳（classroom-entry 同款
 * stamp-on-read）：这份旧作品从此只属于当前访客，同一浏览器的
 * 另一访客不再能列出/认领它；只写认领戳，不删、不改旧记录。
 */
async function readLegacyLevelRecord(levelId: LevelId): Promise<StoredProject | null> {
  const record = await run('readonly', (store) => store.get(levelId))
  if (record === undefined) return null
  if (!isStoredProject(record)) {
    throw new Error('本机旧存档损坏，无法读取')
  }
  return record
}

export async function listLegacyLevelArchives(
  owner: string,
): Promise<LegacyLevelArchive[]> {
  assertKnownOwner(owner)
  assertLegacyClaimable(owner)
  const keys = await run('readonly', (store) => store.getAllKeys())
  const found: LegacyLevelArchive[] = []
  for (const key of keys) {
    if (!isLegacyLevelKey(key)) continue
    try {
      const record = await readLegacyLevelRecord(key)
      if (record) found.push({ levelId: key, savedAt: record.savedAt })
    } catch {
      // 损坏的旧记录：清单里跳过，不因此拦住其他关的找回；
      // 认领/导出点到它时 loadLegacyLevelProject 会如实抛错。
    }
  }
  found.sort(
    (a, b) =>
      L02_LEVEL_ORDER.indexOf(a.levelId) - L02_LEVEL_ORDER.indexOf(b.levelId),
  )
  // Release the list only once the exclusive claim is confirmed under
  // a cross-tab lock; a racing guest or a failed stamp write gets the
  // same refusal as an already-claimed archive. Empty archives never
  // stamp, so a later real archive stays claimable.
  if (found.length > 0 && !(await claimLegacyDraftsExclusive(owner))) {
    throw new Error('当前账号不能读取旧版访客存档。')
  }
  return found
}

/**
 * 按裸键读一份旧单键存档。须传 owner：归属门与 list 相同，登录
 * 账号、已被另一访客认领时拒绝。确实不存在 → null；记录损坏 →
 * 抛错（调用方进 fail-closed，不冒充可用）。读本身不认领、不写
 * 新键；无归属旧存档归谁，只由调用方在用户明确确认后经
 * claimLegacyLevelProject 决定。
 */
export async function loadLegacyLevelProject(
  owner: string,
  levelId: LevelId,
): Promise<StoredProject | null> {
  assertKnownOwner(owner)
  assertLegacyClaimable(owner)
  const record = await readLegacyLevelRecord(levelId)
  if (!record) return null
  // Confirm the exclusive claim before releasing the bytes, so direct
  // load/claim without a prior list cannot bypass the claim boundary.
  if (!(await claimLegacyDraftsExclusive(owner))) {
    throw new Error('当前账号不能读取旧版访客存档。')
  }
  return record
}

/**
 * 把一份旧单键存档认领到当前账号：复制到新键 [owner, 关卡 id]。
 * 原子写入（#637 增量复审 fix 1）：不再“先查目标是否存在、再
 * put”，查与写之间另一标签页写入目标键会被 put 覆盖；一次
 * readwrite 事务里 store.add 在键已存在时以 ConstraintError 原
 * 子失败，任何交错下都不会覆盖已有作品。成功后读回校验字节数
 * （与 saveLevelProject 同款），旧记录原样保留、不删除；目标关
 * 已有保存作品时拒绝认领（不覆盖）；无旧存档时抛错。只能由用
 * 户明确确认后调用，绝不自动划归。
 */
export async function claimLegacyLevelProject(
  owner: string,
  levelId: LevelId,
): Promise<StoredProject> {
  assertKnownOwner(owner)
  assertLegacyClaimable(owner)
  const legacy = await loadLegacyLevelProject(owner, levelId)
  if (!legacy) {
    throw new Error('这一关没有旧存档，无法恢复')
  }
  const savedAt = Date.now()
  try {
    await run('readwrite', (store) =>
      store.add({ bytes: legacy.bytes, savedAt }, [owner, levelId]),
    )
  } catch (error) {
    if (isConstraintError(error)) {
      throw new Error('这一关已有保存的作品，旧存档没有覆盖它')
    }
    throw error
  }
  const readBack = await loadLevelProject(owner, levelId)
  if (!readBack || readBack.bytes.byteLength !== legacy.bytes.byteLength) {
    throw new Error('保存后读回校验失败，作品可能没有存好')
  }
  return readBack
}
