import { collectPracticeWorks } from '@/features/practice/practice-storage'
import { readScratchDraftMeta } from '@/features/scratch-vm/scratch-local-draft'

import { collectGridWorks } from './grid-portfolio'
import { collectLocalPractices } from './local-practice'
import type { GuestProgress } from './local-progress'
import { buildPortfolioWorks } from './portfolio-works'

/**
 * OPS-082 P2: 首页「保存作品」数与作品中心同一口径——启蒙作品快照 +
 * Python 本机草稿（buildPortfolioWorks）+ Grid 作品 + 练习作品 +
 * Scratch 本机草稿（IndexedDB）。完成与保存分开：这里只数真实保存
 * 的作品，永不把课程完成冒充作品、也不把保存冒充完成。
 * 云端 Python 草稿不在本机口径内（作品中心另行标注来源）。
 */
export function countLocalSavedWorks(
  owner: string | null | undefined,
  progress: Pick<GuestProgress, 'projectSnapshots' | 'completedLessonIds'>,
): number {
  if (typeof window === 'undefined' || !owner) return 0
  let count = 0
  try {
    count += buildPortfolioWorks({
      progress,
      practices: collectLocalPractices(window.localStorage, owner),
    }).length
  } catch { /* 单个集合读失败不拖垮其余计数 */ }
  try {
    count += collectGridWorks(window.localStorage, owner).length
  } catch { /* 同上 */ }
  try {
    count += collectPracticeWorks(window.localStorage, owner).length
  } catch { /* 同上 */ }
  return count
}

/** Scratch 本机草稿（IndexedDB）是否存在保存作品，异步补入计数。 */
export async function hasScratchSavedWork(owner: string | null | undefined): Promise<boolean> {
  if (!owner) return false
  try {
    return (await readScratchDraftMeta(owner)) !== null
  } catch {
    return false
  }
}
