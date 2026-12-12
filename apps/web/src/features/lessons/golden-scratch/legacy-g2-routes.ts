export const legacyG2NextLesson = {
  'G2-U1-L02': 'G2-U1-L03',
  'G2-U1-L04': 'G2-U1-L05',
  'G2-U1-L05': 'G2-U1-L06',
  'G2-U1-L06': 'G2-U2-L01',
  'G2-U2-L01': 'G2-U2-L02',
  'G2-U2-L02': 'G2-U2-L03',
  'G2-U2-L03': 'G2-U2-L04',
  'G2-U2-L04': 'G2-U2-L05',
  'G2-U2-L05': 'G2-U2-L06',
  'G2-U2-L06': 'G2-U3-L01',
  'G2-U3-L01': 'G2-U3-L02',
} as const

export type LegacyG2GoldenId = keyof typeof legacyG2NextLesson

export function isLegacyG2GoldenId(id: string): id is LegacyG2GoldenId {
  return Object.hasOwn(legacyG2NextLesson, id)
}

/**
 * OPS-090：golden 正式开放白名单——详情入口、目录与练习返链只认这里。
 *
 * 登记与正式开放彻底区分：
 * - 登记：legacyG2NextLesson 有键 → isLegacyG2GoldenId 为真 → golden 页
 *   （/learn/scratch-lab/<id>/golden）可 URL 直达，判定走 golden judge。
 * - 正式开放：lesson-maturity 的 trialRoute（课程详情 CTA、目录 API、
 *   resolveLessonHref）只对本白名单内的课节生成 /golden 路由。
 * 宿主能力（SYS-125）未激活前，G2-U2-L02 不在白名单内，三条链路全部
 * 保持旧课堂 /learn/scratch-lab/G2-U2-L02。
 *
 * 正式开放的切换点：另行裁定后把 'G2-U2-L02' 加进本表（一行）即可；
 * lesson-maturity 会同时把它的 e2eSpec 切到 g2-golden-day-night.spec.ts。
 * 白名单与已开放的 golden 入口须一一对应（见
 * lesson-maturity-g2-u2-l02-entry.test.ts 的回归测试）。
 */
export const LEGACY_G2_GOLDEN_OPEN_IDS: ReadonlySet<string> = new Set([
  'G2-U1-L01',
  'G2-U1-L02',
  'G2-U1-L03',
  'G2-U1-L04',
  'G2-U1-L05',
  'G2-U1-L06',
  'G2-U2-L01',
  'G2-U2-L03',
  'G2-U2-L04',
  'G2-U2-L05',
  'G2-U2-L06',
  'G2-U3-L01',
])

export function isLegacyG2GoldenOpen(
  id: string,
  openIds: ReadonlySet<string> = LEGACY_G2_GOLDEN_OPEN_IDS,
): boolean {
  return openIds.has(id)
}
