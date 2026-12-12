import { render, screen } from '@testing-library/react'
import { openCourseIds } from '@/features/progress/course-completion'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/' }))

import HomePage from './page'

describe('HomePage (UX-601 学习中心)', () => {
  it('renders the frozen V2 learning center inside the V2 shell with real entry points', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { level: 1, name: /今天继续创造点新东西/ })).toBeInTheDocument()
    expect(screen.getByText(/孩子可以自己做出动画故事/)).toBeInTheDocument()

    for (const id of ['home-title-row', 'story-stage-hero', 'home-progress', 'growth-path', 'home-works']) {
      expect(screen.getByTestId(id)).toBeInTheDocument()
    }

    // OPS-092: identity is unconfirmed in this render, so the CTA and the
    // statistics are loading placeholders — no fake first-visit CTA, no
    // zero masquerading as the real progress.
    expect(screen.getByTestId('home-cta-loading')).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByTestId('home-start')).not.toBeInTheDocument()
    expect(screen.queryByTestId('home-continue')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /看看家长如何陪学/ })).toHaveAttribute('href', '/parent/overview')

    // Frozen V2 illustrations (hero, tracks, example works), never placeholder shapes.
    expect(screen.getAllByRole('img', { name: /示例作品/ })).toHaveLength(5)
    // Progress ring announces loading, not a fabricated 0.
    expect(screen.getByRole('img', { name: '学习进度加载中' })).toBeInTheDocument()
    expect(
      screen.queryByRole('img', { name: `已完成 0 / ${openCourseIds().length} 课` }),
    ).not.toBeInTheDocument()
  })
})
