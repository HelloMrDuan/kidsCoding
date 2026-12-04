/**
 * OPS-071（P0-6：G2-U4 刷新后作品丢失）——恢复校验与防覆盖守卫。
 *
 * 根因（见调查报告）：U4 恢复时只看 `project.targets.length > 0`，GUI 默认
 * 作品（舞台 + Sprite1）与合并后双舞台作品都能通过；恢复失败又静默退回
 * 初始作品，且页头仍显示旧存档的“最后保存”时间；随后一次检查/切关就把
 * 默认/初始作品写进库里，覆盖已保存的好作品。revision 乐观锁拦不住——
 * 页面手里版本号是对的，错的是内容。
 *
 * 两层防线（U4 与 G2-U3-L02 Studio 页共用）：
 * 1. 恢复校验：载入后用 `waitUntilProjectValid()` 等结构有效，再比对载入
 *    工程与库里存档的角色/舞台名集合；对不上视为恢复失败，不设已保存、
 *    不放行检查/切关，等刷新重试。
 * 2. 保存守卫：待写内容是本关初始作品、而库里已有非初始存档时拒绝写入。
 *    初始作品的哈希取“本关载入时桥接侧的往返哈希”（与检查时 getProject
 *    同一条序列化路径），避免 GUI 规范化导致的误判；显式“恢复初始作品”/
 *    “导入 .sb3”由调用方放行，不走守卫。
 */
import { parseSb3, projectHash, type ScratchProject } from './evaluate-project'

/** 角色/舞台名集合（排序后）：判断编辑器里载入的作品是不是库里那份。 */
export function sortedTargetNames(project: ScratchProject): string[] {
  return project.targets.map((target) => target.name).sort()
}

export function sameTargetNames(a: ScratchProject, b: ScratchProject): boolean {
  const aNames = sortedTargetNames(a)
  const bNames = sortedTargetNames(b)
  return aNames.length === bNames.length && aNames.every((name, index) => name === bNames[index])
}

/**
 * 待写内容是初始作品、而库里已有非初始存档时返回 true（拒绝写入）。
 * 三个哈希都来自桥接侧同一条序列化路径（getProject / 载入时校验结果），
 * 可直接比较；任一解析失败返回 false（不拦截，由恢复校验层处理）。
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
