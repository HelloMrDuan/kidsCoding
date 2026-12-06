/**
 * OPS-071（P0-6：G2-U4 刷新后作品丢失）——恢复校验与防覆盖守卫。
 *
 * 根因（见调查报告）：U4 恢复时只看 `project.targets.length > 0`，GUI 默认
 * 作品（舞台 + Sprite1）与合并后双舞台作品都能通过；恢复失败又静默退回
 * 初始作品，且页头仍显示旧存档的“最后保存”时间；随后一次检查/切关就把
 * 默认/初始作品写进库里，覆盖已保存的好作品。revision 乐观锁拦不住——
 * 页面手里版本号是对的，错的是内容。
 *
 * 三层防线（U4 与 G2-U3-L02 Studio 页共用）：
 * 1. 恢复校验：载入后用 `waitUntilProjectValid()` 等结构有效，再用
 *    `validateRestoredProject()` 比对载入工程与库里存档的有效内容
 *    （脚本、变量、列表、广播、造型、声音、当前造型、角色位置/
 *    朝向/大小/显示状态、自定义积木 mutation、造型顺序）；对不上视
 *    为恢复失败，不设已保存、不放行检查/切关，等刷新重试。
 * 2. 保存守卫：`decidePersistSave()` 决定一次保存放不放行。回退态
 *    （存档恢复失败、已退回初始作品）下无论待写内容改没改过都不许写
 *    ——只靠“待写 == 初始作品哈希”拦截不够，改过的回退作品哈希已变，
 *    会从旧守卫 `isStarterOverwrite()` 里漏网；显式“恢复初始作品”/
 *    “导入 .sb3”是另一条用户明确点的路径，由调用方放行，不走守卫。
 * 3. 切关与页面状态机（见 scratch-course-page.tsx）：切关先锁定入口，
 *    再载入校验目标关，成功后才提交关卡状态；任何失败都留在当前关。
 *
 * 校验的规范化口径（`validateRestoredProject` 的取舍，写给复核看）：
 * - 比的是“有效内容”，不是字节：积木/变量的内部 id 只认名字与值，
 *   积木在画布上的 x/y、parent 链、topLevel 标记不认，字段 [值, id]
 *   只认值；这几处是 Scratch 序列化往返时最常见的规范化差异。
 * - 每个目标（舞台/角色）单独比：脚本、变量、列表、广播、造型
 *   （名字 + 素材身份 assetId/md5ext/dataFormat + 顺序）、声音、
 *   当前造型、角色位置（x/y）、朝向、大小、显示状态；自定义积木
 *   的 mutation 只认 proccode、参数名、参数默认值与 warp（见
 *   `normalizeMutation`）；目标按（舞台/角色 + 名字）配对，同名多个
 *   时按内容摘要配对。
 * - 故意不比的：meta（semver/vm/agent 随环境变）、monitors（变量监视
 *   器的显示状态）、comments（画布批注的位置与文本）、音量/节奏/
 *   视频状态、图层顺序（layerOrder）、造型内部的 bitmapResolution 与
 *   旋转中心（由素材派生）。这些不是孩子作品的有效内容，GUI 往返
 *   可能改写它们；比了只会让正常恢复误判失败。造型“顺序”与图层
 *   顺序是两回事：造型顺序决定“下一个造型”切到哪一个，是作品
 *   运行的有效内容，所以比；图层顺序是角色之间的上下层，不比。
 * - 浮动积木（没连上的）也算内容：保存时有、载入后没了，就是丢了。
 */
import { parseSb3, projectHash, type ScratchBlock, type ScratchProject } from './evaluate-project'

/** 角色/舞台名集合（排序后）：弱预检，只用于快速区分明显不同的作品。真正的恢复校验用 `validateRestoredProject`。 */
export function sortedTargetNames(project: ScratchProject): string[] {
  return project.targets.map((target) => target.name).sort()
}

/**
 * 弱预检：只认角色/舞台名集合是否相同。同名但脚本/变量/素材不同时
 * 会误判通过，因此恢复校验必须用 `validateRestoredProject`，不能只用它。
 * 保留导出：L02 旧分支与既有测试仍在用；新代码不要再把它当作恢复通过的依据。
 */
export function sameTargetNames(a: ScratchProject, b: ScratchProject): boolean {
  const aNames = sortedTargetNames(a)
  const bNames = sortedTargetNames(b)
  return aNames.length === bNames.length && aNames.every((name, index) => name === bNames[index])
}

/**
 * 待写内容是初始作品、而库里已有非初始存档时返回 true（拒绝写入）。
 * 三个哈希都来自桥接侧同一条序列化路径（getProject / 载入时校验结果），
 * 可直接比较；任一解析失败返回 false（不拦截，由恢复校验层处理）。
 * 注意：它只能拦住“没改过的初始作品”；改过的回退作品哈希已变，不归
 * 它管——回退态的拦截由 `decidePersistSave()` 的 fellBack 分支负责。
 */
export function isStarterOverwrite(
  incomingHash: string,
  storedHash: string,
  starterHash: string,
): boolean {
  return incomingHash === starterHash && storedHash !== starterHash
}

/** 解析 .sb3 字节并算内容哈希；解析失败返回 null（不抛错）。 */
export async function hashOfSb3(bytes: ArrayBuffer): Promise<string | null> {
  try {
    return projectHash(await parseSb3(bytes))
  } catch {
    return null
  }
}

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** JSON 规范化：对象 key 排序，数组保序；只用于纯数据比较（project.json 无循环引用）。 */
function canonicalValue(value: unknown, depth = 0): unknown {
  if (depth > 64) return '[超深]'
  if (Array.isArray(value)) return value.map((item) => canonicalValue(item, depth + 1))
  if (isRecord(value)) {
    const out: UnknownRecord = {}
    for (const key of Object.keys(value).sort()) out[key] = canonicalValue(value[key], depth + 1)
    return out
  }
  return value
}

/**
 * 一块积木的内容摘要：opcode + 字段值 + 输入 + next 链。
 * 不认：x/y、parent、topLevel、内部 id。输入里的积木引用递归展开，
 * 变量引用 [12, 名字, id] 只认名字，字面量只认值；循环引用与超深
 * 链用占位符截断，不抛错。
 */
function blockShape(
  id: string,
  blocks: Record<string, ScratchBlock>,
  path: Set<string>,
  depth: number,
): unknown {
  if (path.has(id)) return '[循环]'
  if (depth > 200) return '[超深]'
  const block = blocks[id]
  if (!block) return '[缺失]'
  const nextPath = new Set(path)
  nextPath.add(id)
  const fields: UnknownRecord = {}
  for (const key of Object.keys(block.fields ?? {}).sort()) {
    const field = (block.fields as Record<string, unknown>)[key]
    // 字段形如 [值, 引用 id?]：只认值本身（变量字段 [名字, id] 只认名字）。
    fields[key] = Array.isArray(field) ? field[0] : field
  }
  const inputs: UnknownRecord = {}
  for (const key of Object.keys(block.inputs ?? {}).sort()) {
    inputs[key] = normalizeInputValue(
      (block.inputs as Record<string, unknown>)[key],
      blocks,
      nextPath,
      depth + 1,
    )
  }
  const raw = block as unknown as UnknownRecord
  return {
    opcode: block.opcode,
    shadow: raw.shadow === true,
    fields,
    inputs,
    mutation: normalizeMutation(raw.mutation),
    next:
      typeof block.next === 'string' && block.next
        ? blockShape(block.next, blocks, nextPath, depth + 1)
        : null,
  }
}

/**
 * 一个输入槽的值：积木引用递归展开；变量引用只认名字与影子默认值；
 * 字面量只认类型码与值；其他原样规范化。
 */
function normalizeInputValue(
  value: unknown,
  blocks: Record<string, ScratchBlock>,
  path: Set<string>,
  depth: number,
): unknown {
  if (typeof value === 'string') {
    return blocks[value] ? blockShape(value, blocks, path, depth) : value
  }
  if (Array.isArray(value)) {
    const [, inner, shadow] = value as unknown[]
    if (typeof inner === 'string' && blocks[inner]) {
      return blockShape(inner, blocks, path, depth)
    }
    if (Array.isArray(inner) && typeof inner[0] === 'number') {
      // 变量引用 [12, 名字, id]：只认名字；字面量 [类型码, 值]：只认值。
      if (inner[0] === 12) return { var: inner[1], shadow: canonicalValue(shadow) }
      return { lit: inner[0], value: canonicalValue(inner[1]) }
    }
    return canonicalValue(value)
  }
  return canonicalValue(value)
}

/**
 * 自定义积木 mutation 的内容摘要（收口整改项 1）：只认实际影响
 * 作品运行的有效内容——proccode（自定义积木的牌子）、参数名
 * （argumentnames）、参数默认值（argumentdefaults）、warp（是否
 * 不刷新屏幕运行）。不认：tagName/children（序列化包装）、
 * argumentids（内部引用 id，与“字段只认值不认 id”同一口径——
 * 孩子改了参数名或默认值一定会变 proccode/argumentnames/
 * argumentdefaults，光换 id 不影响运行）。JSON 字符串字段解析
 * 后规范化，空白差异不认；解析失败时按原字符串比。
 */
function normalizeMutation(value: unknown): unknown {
  if (!isRecord(value)) return value === undefined ? null : canonicalValue(value)
  const out: UnknownRecord = {}
  for (const key of Object.keys(value).sort()) {
    if (key === 'tagName' || key === 'children' || key === 'argumentids') continue
    const entry = value[key]
    if (typeof entry === 'string') {
      try {
        out[key] = canonicalValue(JSON.parse(entry))
      } catch {
        out[key] = entry
      }
    } else {
      out[key] = canonicalValue(entry)
    }
  }
  return out
}

/** 一个目标全部积木的内容摘要：每块积木的形状取多重集，与 id 无关（改名/重排 id 不影响）。 */
function blocksDigest(blocks: Record<string, ScratchBlock>): string {
  const shapes = Object.keys(blocks).map((id) =>
    JSON.stringify(blockShape(id, blocks, new Set(), 0)),
  )
  shapes.sort()
  return JSON.stringify(shapes)
}

/** 名字 → 值的映射摘要：变量/列表只认 [名字, 值]，广播只认消息名；id 只用于遍历，不进入摘要。 */
function namedMapDigest(
  map: Record<string, unknown> | undefined,
  normalize: (value: unknown) => unknown,
): string {
  if (!map) return '[]'
  const entries = Object.values(map).map((value) => JSON.stringify(normalize(value)))
  entries.sort()
  return JSON.stringify(entries)
}

/**
 * 素材摘要：只认名字与素材身份（assetId/md5ext/dataFormat），不认派生字段。
 * 默认不认顺序；传 ordered=true 时认顺序——造型顺序决定“下一个造型”
 * 切到哪一个，是作品运行的有效内容（收口整改项 1）。声音顺序不影响
 * 运行，保持不认顺序。
 */
function assetsDigest(items: readonly unknown[] | undefined, ordered = false): string {
  const entries = (items ?? []).map((item) => {
    const raw = (item ?? {}) as UnknownRecord
    return JSON.stringify([
      typeof raw.name === 'string' ? raw.name : '',
      raw.assetId ?? null,
      raw.md5ext ?? null,
      raw.dataFormat ?? null,
    ])
  })
  if (!ordered) entries.sort()
  return JSON.stringify(entries)
}

type TargetParts = {
  key: string
  isStage: boolean
  name: string
  currentCostume: number
  x: number
  y: number
  direction: number
  size: number
  visible: boolean
  variables: string
  lists: string
  broadcasts: string
  costumes: string
  sounds: string
  blocks: string
}

function targetParts(
  target: ScratchProject['targets'][number],
): TargetParts {
  const isStage = target.isStage === true
  // 角色位置/朝向/大小/显示状态是 project.json 的目标字段（ScratchTarget
  // 类型未声明，用 UnknownRecord 透传，与 blockShape 取 shadow 同款做法）；
  // 缺失时按 Scratch 默认值补齐（x 0、y 0、朝向 90、大小 100、显示），
  // 避免“旧工具没写字段”被误判为与 GUI 默认值不同。
  const raw = target as unknown as UnknownRecord
  const numOr = (value: unknown, fallback: number): number =>
    typeof value === 'number' ? value : fallback
  return {
    key: `${isStage ? 'stage' : 'sprite'}:${target.name}`,
    isStage,
    name: target.name,
    currentCostume: target.currentCostume ?? 0,
    x: numOr(raw.x, 0),
    y: numOr(raw.y, 0),
    direction: numOr(raw.direction, 90),
    size: numOr(raw.size, 100),
    visible: typeof raw.visible === 'boolean' ? raw.visible : true,
    variables: namedMapDigest(target.variables, (value) =>
      Array.isArray(value) ? [value[0], canonicalValue(value[1])] : canonicalValue(value),
    ),
    lists: namedMapDigest(target.lists, (value) =>
      Array.isArray(value) ? [value[0], canonicalValue(value[1])] : canonicalValue(value),
    ),
    broadcasts: namedMapDigest(target.broadcasts, (value) =>
      typeof value === 'string' ? value : canonicalValue(value),
    ),
    costumes: assetsDigest(target.costumes, true),
    sounds: assetsDigest(target.sounds),
    blocks: blocksDigest(target.blocks ?? {}),
  }
}

function sortedExtensions(project: ScratchProject): string[] {
  const raw = (project as unknown as UnknownRecord).extensions
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is string => typeof item === 'string').sort()
}

function targetLabel(parts: TargetParts): string {
  return parts.isStage ? '舞台' : `角色“${parts.name}”`
}

export type RestoreValidationResult = { ok: true } | { ok: false; reason: string }

/**
 * 恢复校验（#628 整改项 1，共享接口，#637 复用）：
 * 比对桥接侧载入的工程与库里存档的有效内容。ok 不代表字节相同，
 * 只代表脚本、变量、列表、广播、造型（名字、素材与顺序）、声音、
 * 当前造型、角色位置/朝向/大小/显示状态、自定义积木 mutation 与
 * 扩展都对得上；任何一项对不上都返回中文原因，供页面直接展示
 * （不丢数据，只报失败）。
 *
 * #637 复用方式：把 `loadStoredAndCheck()` 里的本地 `sameTargetNames`
 * 换成 `validateRestoredProject(check.project, expected)`，失败分支
 * 保持现有 fail-closed 处理（不设已保存、不放行，等刷新重试）。
 */
export function validateRestoredProject(
  loaded: ScratchProject,
  expected: ScratchProject,
): RestoreValidationResult {
  const loadedTargets = loaded.targets ?? []
  const expectedTargets = expected.targets ?? []
  if (loadedTargets.length !== expectedTargets.length) {
    return {
      ok: false,
      reason: `角色数量对不上：保存了 ${expectedTargets.length} 个，编辑器里有 ${loadedTargets.length} 个`,
    }
  }
  const byKeyThenBlocks = (a: TargetParts, b: TargetParts): number => {
    if (a.key !== b.key) return a.key < b.key ? -1 : 1
    if (a.blocks !== b.blocks) return a.blocks < b.blocks ? -1 : 1
    return 0
  }
  const loadedParts = loadedTargets.map(targetParts).sort(byKeyThenBlocks)
  const expectedParts = expectedTargets.map(targetParts).sort(byKeyThenBlocks)
  for (let index = 0; index < expectedParts.length; index += 1) {
    const expectedPart = expectedParts[index]
    const loadedPart = loadedParts[index]
    if (loadedPart.key !== expectedPart.key) {
      // 多重集差：找出保存里有、编辑器里没有的那一个。
      const loadedCounts = new Map<string, number>()
      for (const part of loadedParts) {
        loadedCounts.set(part.key, (loadedCounts.get(part.key) ?? 0) + 1)
      }
      let missing = expectedPart
      for (const part of expectedParts) {
        const remaining = loadedCounts.get(part.key) ?? 0
        if (remaining === 0) {
          missing = part
          break
        }
        loadedCounts.set(part.key, remaining - 1)
      }
      return {
        ok: false,
        reason: `角色/舞台对不上：保存的有${targetLabel(missing)}，编辑器里没有`,
      }
    }
    const label = targetLabel(expectedPart)
    if (loadedPart.blocks !== expectedPart.blocks) {
      return { ok: false, reason: `${label}的积木不一样（脚本或积木内容有变化）` }
    }
    if (loadedPart.variables !== expectedPart.variables) {
      return { ok: false, reason: `${label}的变量不一样（变量名或变量值有变化）` }
    }
    if (loadedPart.lists !== expectedPart.lists) {
      return { ok: false, reason: `${label}的列表不一样（列表名或列表内容有变化）` }
    }
    if (loadedPart.broadcasts !== expectedPart.broadcasts) {
      return { ok: false, reason: `${label}的广播消息不一样（广播名有变化）` }
    }
    if (loadedPart.costumes !== expectedPart.costumes) {
      return { ok: false, reason: `${label}的造型不一样（造型名字、素材或顺序有变化）` }
    }
    if (loadedPart.sounds !== expectedPart.sounds) {
      return { ok: false, reason: `${label}的声音不一样（声音名字或素材有变化）` }
    }
    if (loadedPart.currentCostume !== expectedPart.currentCostume) {
      return { ok: false, reason: `${label}的当前造型不一样` }
    }
    if (loadedPart.x !== expectedPart.x || loadedPart.y !== expectedPart.y) {
      return { ok: false, reason: `${label}的位置不一样（角色位置有变化）` }
    }
    if (loadedPart.direction !== expectedPart.direction) {
      return { ok: false, reason: `${label}的朝向不一样（角色朝向有变化）` }
    }
    if (loadedPart.size !== expectedPart.size) {
      return { ok: false, reason: `${label}的大小不一样（角色大小有变化）` }
    }
    if (loadedPart.visible !== expectedPart.visible) {
      return { ok: false, reason: `${label}的显示状态不一样（隐藏/显示有变化）` }
    }
  }
  const loadedExtensions = sortedExtensions(loaded)
  const expectedExtensions = sortedExtensions(expected)
  if (JSON.stringify(loadedExtensions) !== JSON.stringify(expectedExtensions)) {
    return { ok: false, reason: '扩展不一样：保存的作品与编辑器里的扩展对不上' }
  }
  return { ok: true }
}

export type PersistSaveDecision =
  | { blocked: false; reason: null }
  | { blocked: true; reason: 'fallback' | 'starter-overwrite' }

/**
 * 保存守卫决策（#628 整改项 3，U4 `persistLevel` 用）：
 * - 显式重置/导入（用户明确点的“恢复初始作品”或导入文件）直接放行，
 *   它是另一条路径，不与普通检查保存混用。
 * - 回退态（存档恢复失败、已退回初始作品）下一律拦截：无论待写内容
 *   是没改过的初始作品还是改过的回退作品，都不许覆盖原存档。改过的
 *   回退作品哈希已变，只靠 `isStarterOverwrite()` 会漏网，这是本
 *   整改补上的洞。
 * - 非回退态时沿用旧守卫：待写是初始作品、库里已有非初始存档时拦截。
 */
export function decidePersistSave(args: {
  /** 该关正处在“存档恢复失败、已退回初始作品”状态。 */
  fellBack: boolean
  /** 本次保存来自显式重置/导入，不是普通检查保存。 */
  explicitReset: boolean
  incomingHash: string | null
  storedHash: string | null
  starterHash: string | null
}): PersistSaveDecision {
  if (args.explicitReset) return { blocked: false, reason: null }
  if (args.fellBack) return { blocked: true, reason: 'fallback' }
  if (
    args.incomingHash &&
    args.storedHash &&
    args.starterHash &&
    isStarterOverwrite(args.incomingHash, args.storedHash, args.starterHash)
  ) {
    return { blocked: true, reason: 'starter-overwrite' }
  }
  return { blocked: false, reason: null }
}
