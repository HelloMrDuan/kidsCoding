import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const { ownerRef } = vi.hoisted(() => ({ ownerRef: { current: null as string | null } }))
vi.mock('@/features/lessons/use-resolved-draft-owner', () => ({
  useResolvedDraftOwner: () => ownerRef.current,
}))
vi.mock('@/features/create/workspace', () => ({
  WorkspaceLink: (props: Record<string, unknown>) => <a {...props} />,
}))

import { CourseDetailCta } from './course-detail-cta'

describe('OPS-092 course-detail CTA loading placeholder', () => {
  it('while the owner is unconfirmed it shows loading, never 开始学习, and stays a link', () => {
    ownerRef.current = null
    render(
      <CourseDetailCta lessonId="G0-U1-L01" trialRoute="/studio/blockly/grid/G0-U1-L01" testId="cta" />,
    )
    const cta = screen.getByTestId('cta')
    expect(cta).toHaveAttribute('data-entry-state', 'loading')
    expect(cta).toHaveAttribute('aria-busy', 'true')
    expect(cta).toHaveAttribute('href', '/studio/blockly/grid/G0-U1-L01')
    expect(cta.textContent).toContain('加载中')
    expect(cta.textContent).not.toContain('开始学习')
  })

  it('once confirmed with no draft or completion it shows the real 开始学习', () => {
    window.localStorage.clear()
    ownerRef.current = 'guest:11111111-1111-4111-8111-111111111111'
    render(
      <CourseDetailCta lessonId="G0-U1-L01" trialRoute="/studio/blockly/grid/G0-U1-L01" testId="cta" />,
    )
    const cta = screen.getByTestId('cta')
    expect(cta).toHaveAttribute('data-entry-state', 'start')
    expect(cta.textContent).toContain('开始学习')
  })
})
