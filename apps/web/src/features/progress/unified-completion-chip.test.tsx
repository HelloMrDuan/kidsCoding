import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const { state } = vi.hoisted(() => ({
  state: {
    ready: false,
    progress: { completedLessonIds: [] as string[], completedCourseIds: [] as string[] },
  },
}))
vi.mock('./use-owner-progress', () => ({
  useOwnerProgress: () => ({ owner: state.ready ? 'guest:x' : null, ...state }),
}))

import { openCourseIds } from './course-completion'
import { UnifiedCompletionChip } from './unified-completion-chip'

describe('OPS-092 UnifiedCompletionChip loading placeholder', () => {
  it('shows a placeholder while the owner is unconfirmed, never a fake zero', () => {
    state.ready = false
    state.progress = { completedLessonIds: [], completedCourseIds: [] }
    render(<UnifiedCompletionChip />)
    const chip = screen.getByTestId('unified-completion')
    expect(chip).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('stat-loading')).toBeInTheDocument()
    expect(chip.textContent).not.toContain('已完成 0')
  })

  it('shows a real zero once confirmed with no completions', () => {
    state.ready = true
    state.progress = { completedLessonIds: [], completedCourseIds: [] }
    render(<UnifiedCompletionChip />)
    expect(screen.getByTestId('unified-completion')).toHaveTextContent(
      `已完成 0 / ${openCourseIds().length} 节`,
    )
    expect(screen.queryByTestId('stat-loading')).not.toBeInTheDocument()
  })

  it('shows the stable value once confirmed', () => {
    state.ready = true
    state.progress = { completedLessonIds: [], completedCourseIds: ['G0-U1-L01', 'G1-U1-L01'] }
    render(<UnifiedCompletionChip />)
    expect(screen.getByTestId('unified-completion')).toHaveTextContent(
      `已完成 2 / ${openCourseIds().length} 节`,
    )
  })
})
