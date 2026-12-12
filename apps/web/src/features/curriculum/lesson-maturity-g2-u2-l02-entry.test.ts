import { describe, expect, it } from 'vitest'

import { resolveLessonHref } from '@/features/lessons/classroom-entry'
import {
  isLegacyG2GoldenId,
  isLegacyG2GoldenOpen,
  LEGACY_G2_GOLDEN_OPEN_IDS,
} from '@/features/lessons/golden-scratch/legacy-g2-routes'
import { getLessonMaturity, legacyG2TrialIntegrationFor, trialIntegrations } from './lesson-maturity'

/**
 * OPS-090 入口保护回归：G2-U2-L02 的 golden 实现已登记，但宿主能力
 * （SYS-125）未激活前，详情入口、目录与练习返链全部保持旧课堂。
 *
 * 核实结论（见 l02-v2.1-revision.md §8）：lesson-maturity.ts 的通用 G2
 * 登记按 isLegacyG2GoldenId 动态生成 /golden 路由，仅加 legacy-g2-routes.ts
 * 的 L02 键就会同时翻转详情 CTA（trialRoute）、目录 API 与 resolveLessonHref；
 * 目录列表卡片本身只链到详情页（/learn/catalog/<id>），翻转点也在详情 CTA。
 * 练习返链本就不受路由键影响（practice-hub 按 engine/platform 落点，
 * L02 的练习没有 'g3-golden' platform），本文件只钉住详情与目录两条链路，
 * 练习返链见 practice-back-href.test.ts。
 */
describe('OPS-090 G2-U2-L02 入口保护：登记与正式开放彻底区分', () => {
  it('L02 已登记 golden 实现：golden 页可 URL 直达，但未正式开放', () => {
    // 登记：golden 页的 notFound 门只认 isLegacyG2GoldenId。
    expect(isLegacyG2GoldenId('G2-U2-L02')).toBe(true)
    // 未正式开放：不在白名单内。
    expect(isLegacyG2GoldenOpen('G2-U2-L02')).toBe(false)
    expect(LEGACY_G2_GOLDEN_OPEN_IDS.has('G2-U2-L02')).toBe(false)
  })

  it('详情入口与目录：L02 的 trialRoute 保持旧课堂', () => {
    const m = getLessonMaturity('G2-U2-L02')!
    expect(m.trialAvailable).toBe(true)
    expect(m.level).toBe(3)
    expect(m.trialRoute).toBe('/learn/scratch-lab/G2-U2-L02')
    expect(trialIntegrations['G2-U2-L02'].route).toBe('/learn/scratch-lab/G2-U2-L02')
    // 未开放时 e2eSpec 仍指旧课堂 spec；开放后才切 day-night 专属 spec。
    expect(trialIntegrations['G2-U2-L02'].e2eSpec).toBe('tests/e2e/scratch-g2-u1.spec.ts')
  })

  it('resolveLessonHref 对 L02 返回旧课堂（不是 golden，也不是详情页兜底）', async () => {
    await expect(resolveLessonHref('G2-U2-L02')).resolves.toBe('/learn/scratch-lab/G2-U2-L02')
  })

  it('已正式开放的 12 节 golden 入口不受保护影响', () => {
    expect(LEGACY_G2_GOLDEN_OPEN_IDS.size).toBe(12)
    for (const id of LEGACY_G2_GOLDEN_OPEN_IDS) {
      expect(getLessonMaturity(id)!.trialRoute).toBe(`/learn/scratch-lab/${id}/golden`)
    }
    // 三个有专属 spec 的 U1 课节仍用自己的 spec，不受通用登记影响。
    expect(trialIntegrations['G2-U1-L01'].e2eSpec).toBe('tests/e2e/g2-golden-park-friends.spec.ts')
    expect(trialIntegrations['G2-U1-L02'].e2eSpec).toBe('tests/e2e/g2-golden-cat-costumes.spec.ts')
    expect(trialIntegrations['G2-U1-L03'].e2eSpec).toBe('tests/e2e/g2-golden-concert.spec.ts')
  })

  it('能力开关打开的路径（单测演练，不激活生产）：白名单加 L02 后路由与 spec 一并翻转', () => {
    const opened = new Set([...LEGACY_G2_GOLDEN_OPEN_IDS, 'G2-U2-L02'])
    expect(isLegacyG2GoldenOpen('G2-U2-L02', opened)).toBe(true)
    expect(legacyG2TrialIntegrationFor('G2-U2-L02', opened)).toEqual({
      engine: 'scratch-vm',
      route: '/learn/scratch-lab/G2-U2-L02/golden',
      e2eSpec: 'tests/e2e/g2-golden-day-night.spec.ts',
    })
    // 未开放时保持旧课堂。
    expect(legacyG2TrialIntegrationFor('G2-U2-L02')).toEqual({
      engine: 'scratch-vm',
      route: '/learn/scratch-lab/G2-U2-L02',
      e2eSpec: 'tests/e2e/scratch-g2-u1.spec.ts',
    })
    // 开关只影响 L02：已开放的课节在两种白名单下结果一致。
    expect(legacyG2TrialIntegrationFor('G2-U2-L01', opened)).toEqual(
      legacyG2TrialIntegrationFor('G2-U2-L01'),
    )
    expect(legacyG2TrialIntegrationFor('G2-U2-L01')).toEqual({
      engine: 'scratch-vm',
      route: '/learn/scratch-lab/G2-U2-L01/golden',
      e2eSpec: 'tests/e2e/g2-golden-legacy-courses.spec.ts',
    })
  })
})
