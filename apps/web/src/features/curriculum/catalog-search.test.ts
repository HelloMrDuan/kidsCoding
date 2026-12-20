import { afterEach, describe, expect, it } from 'vitest'

import { searchCatalogLessons } from './catalog-search'

describe('searchCatalogLessons', () => {
  afterEach(() => {
    delete process.env.KC_UNRELEASED_COURSE_PREVIEW
  })
  it('finds a lesson by exact id, with or without separators', () => {
    for (const query of ['G1-U1-L01', 'g1u1l01', 'g1 u1 l01']) {
      const { results } = searchCatalogLessons(query)
      expect(results[0]?.lesson.id).toBe('G1-U1-L01')
    }
  })

  it('finds lessons by title and by concept', () => {
    const byTitle = searchCatalogLessons('小狐狸')
    expect(byTitle.total).toBeGreaterThan(0)
    expect(byTitle.results.some(({ lesson }) => lesson.title.includes('小狐狸'))).toBe(true)

    const byConcept = searchCatalogLessons('循环')
    expect(byConcept.total).toBeGreaterThan(0)
    expect(
      byConcept.results.some(
        ({ lesson, unit }) =>
          lesson.focusConcept.includes('循环') ||
          lesson.concepts?.some((concept) => concept.includes('循环')) ||
          unit.concepts.some((concept) => concept.includes('循环')),
      ),
    ).toBe(true)
  })

  it('requires every token to match, across fields', () => {
    const { results } = searchCatalogLessons('G0 小狐狸')
    expect(results.length).toBeGreaterThan(0)
    expect(results.every(({ track }) => track.id === 'G0')).toBe(true)
  })

  it('returns nothing for an empty or unmatched query and caps results', () => {
    expect(searchCatalogLessons('   ')).toEqual({ total: 0, results: [] })
    expect(searchCatalogLessons('不存在的知识点xyz').total).toBe(0)

    const capped = searchCatalogLessons('G1', 5)
    expect(capped.total).toBeGreaterThan(5)
    expect(capped.results).toHaveLength(5)
  })

  // OPS-105：未开放课 G2-U2-L02 不得作为正式可学习结果返回，
  // 与目录/地图/详情/课堂门禁统一（course-release-gate）。
  it('hides unreleased G2-U2-L02 by id, title and concept', () => {
    for (const query of ['G2-U2-L02', 'g2u2l02', '制作昼夜交替']) {
      const outcome = searchCatalogLessons(query)
      expect(outcome.results.some(({ lesson }) => lesson.id === 'G2-U2-L02')).toBe(false)
      expect(outcome.total).toBe(0)
    }
    // 知识点「循环」是该课 focusConcept：结果里不得混入未开放课，
    // 但已开放的循环课照常返回（不误隐藏）。
    const byConcept = searchCatalogLessons('循环', 500)
    expect(byConcept.total).toBeGreaterThan(0)
    expect(byConcept.results.some(({ lesson }) => lesson.id === 'G2-U2-L02')).toBe(false)
  })

  it('still finds released lessons around the unreleased one', () => {
    for (const id of ['G2-U2-L01', 'G2-U1-L01', 'G1-U1-L01']) {
      const { results } = searchCatalogLessons(id)
      expect(results[0]?.lesson.id).toBe(id)
    }
  })

  it('only returns the unreleased lesson under explicit internal preview', () => {
    process.env.KC_UNRELEASED_COURSE_PREVIEW = '1'
    expect(searchCatalogLessons('G2-U2-L02').results[0]?.lesson.id).toBe('G2-U2-L02')
    process.env.KC_UNRELEASED_COURSE_PREVIEW = '0'
    expect(searchCatalogLessons('G2-U2-L02').total).toBe(0)
  })
})
