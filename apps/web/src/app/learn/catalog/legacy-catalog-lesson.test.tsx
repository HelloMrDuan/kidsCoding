import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LegacyCatalogLesson } from './[lessonId]/legacy-catalog-lesson'

describe('OPS-102 legacy detail entry + steps', () => {
  it('A0-U1-L01 detail has a classify classroom entry and route steps', () => {
    render(<LegacyCatalogLesson lessonId="A0-U1-L01" />)
    const entry = screen.getByTestId('classify-trial-entry')
    expect(entry.getAttribute('href')).toBe('/learn/classify-lab/A0-U1-L01')
    expect(screen.getByTestId('course-detail-route')).toBeTruthy()
    expect(screen.getByText('给 6 种工具分类')).toBeTruthy()
  })
  it('P0-U1-L02 detail shows classroom route steps', () => {
    render(<LegacyCatalogLesson lessonId="P0-U1-L02" />)
    expect(screen.getByTestId('course-detail-route')).toBeTruthy()
    expect(screen.getByTestId('python-multi-trial-entry')).toBeTruthy()
  })
})
