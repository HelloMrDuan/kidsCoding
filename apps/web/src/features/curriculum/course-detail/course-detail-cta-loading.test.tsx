import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const { ownerRef, scans } = vi.hoisted(() => ({
  ownerRef: { current: null as string | null },
  scans: new Map<string, { promise: Promise<string[]>; resolve: (ids: string[]) => void }>(),
}))
vi.mock('@/features/lessons/use-resolved-draft-owner', () => ({
  useResolvedDraftOwner: () => ownerRef.current,
}))
vi.mock('@/features/progress/course-completion', () => ({
  reconcileHistoricalCompletions: (owner: string) => {
    let scan = scans.get(owner)
    if (!scan) {
      let resolve!: (ids: string[]) => void
      const promise = new Promise<string[]>((r) => {
        resolve = r
      })
      scan = { promise, resolve }
      scans.set(owner, scan)
    }
    return scan.promise
  },
  summarizeCourseCompletion: (progress: { completedCourseIds?: string[] }) => ({
    completedIds: progress.completedCourseIds ?? [],
  }),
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

  it('OPS-092 HOLD: confirmed owner still loading until the historical scan settles, href clickable', async () => {
    window.localStorage.clear()
    ownerRef.current = 'guest:11111111-1111-4111-8111-111111111111'
    render(
      <CourseDetailCta lessonId="G0-U1-L01" trialRoute="/studio/blockly/grid/G0-U1-L01" testId="cta" />,
    )
    const cta = screen.getByTestId('cta')
    // History not yet recognized: no premature 开始学习, link unchanged.
    expect(cta).toHaveAttribute('data-entry-state', 'loading')
    expect(cta).toHaveAttribute('href', '/studio/blockly/grid/G0-U1-L01')
    expect(cta.textContent).not.toContain('开始学习')
    await act(async () => {
      scans.get('guest:11111111-1111-4111-8111-111111111111')?.resolve([])
    })
    expect(cta).toHaveAttribute('data-entry-state', 'start')
    expect(cta.textContent).toContain('开始学习')
  })
})
