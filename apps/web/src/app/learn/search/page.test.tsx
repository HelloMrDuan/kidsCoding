import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import SearchPage from './page'

describe('course search page', () => {
  afterEach(() => {
    delete process.env.KC_UNRELEASED_COURSE_PREVIEW
  })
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

  // OPS-105：未开放课在搜索页不得出现为可试玩结果（课号/课名两路）。
  it('does not offer unreleased G2-U2-L02 as a playable search result', async () => {
    for (const q of ['G2-U2-L02', '制作昼夜交替']) {
      const { unmount } = render(
        await SearchPage({ searchParams: Promise.resolve({ q }) }),
      )
      expect(screen.queryByTestId('search-result-G2-U2-L02')).toBeNull()
      expect(screen.getByTestId('search-empty')).toBeInTheDocument()
      expect(screen.queryByText(/实验可试玩/)).toBeNull()
      unmount()
    }
  })

  it('says so when nothing matches', async () => {
    render(await SearchPage({ searchParams: Promise.resolve({ q: '不存在的知识点xyz' }) }))
    expect(screen.getByTestId('search-empty')).toHaveTextContent('没有找到')
  })
})
