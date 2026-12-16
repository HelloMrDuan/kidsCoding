import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import SearchPage from './page'

describe('course search page', () => {
  it('links a lesson-id hit to its catalog detail page', async () => {
    render(await SearchPage({ searchParams: Promise.resolve({ q: 'G1-U1-L01' }) }))
    expect(screen.getByTestId('search-result-G1-U1-L01')).toHaveAttribute(
      'href',
      '/learn/catalog/G1-U1-L01',
    )
    expect(screen.getByLabelText('课号、课程名或知识点')).toHaveValue('G1-U1-L01')
  })

  it('shows examples instead of dumping the whole catalog without a query', async () => {
    render(await SearchPage({ searchParams: Promise.resolve({}) }))
    expect(screen.getByTestId('search-hint')).toBeInTheDocument()
    expect(screen.queryByTestId('search-summary')).toBeNull()
  })

  it('handles repeated q params and blank q without crashing', async () => {
    render(await SearchPage({ searchParams: Promise.resolve({ q: ['G1-U1-L01', '循环'] }) }))
    expect(screen.getByTestId('search-result-G1-U1-L01')).toBeInTheDocument()
  })

  it('treats blank q as no query', async () => {
    render(await SearchPage({ searchParams: Promise.resolve({ q: '   ' }) }))
    expect(screen.getByTestId('search-hint')).toBeInTheDocument()
  })

  it('handles repeated blank-first q params', async () => {
    render(await SearchPage({ searchParams: Promise.resolve({ q: ['', '  ', 'G1-U1-L01'] }) }))
    expect(screen.getByTestId('search-result-G1-U1-L01')).toBeInTheDocument()
  })

  it('says so when nothing matches', async () => {
    render(await SearchPage({ searchParams: Promise.resolve({ q: '不存在的知识点xyz' }) }))
    expect(screen.getByTestId('search-empty')).toHaveTextContent('没有找到')
  })
})
