import { describe, expect, it } from 'vitest'

import { searchCatalogLessons } from './catalog-search'

describe('searchCatalogLessons', () => {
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
})
