import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { readGuestProgress } from '@/features/progress/local-progress'

import { ClassifyLab } from './classify-lab'

const OWNER_A = 'guest:11111111-1111-4111-8111-111111111111'
const OWNER_B = 'guest:22222222-2222-4222-8222-222222222222'
let mockOwner: string | null = OWNER_A

vi.mock('@/features/lessons/use-resolved-draft-owner', () => ({
  useResolvedDraftOwner: () => mockOwner,
}))

const EXPECTED: Record<string, string> = {
  'nav-software': 'ai',
  calculator: 'traditional',
  'paper-ruler': 'non_digital',
  'photo-flower': 'ai',
  'alarm-clock': 'traditional',
  notebook: 'non_digital',
}

function answerAll(correctCount: number) {
  Object.entries(EXPECTED).forEach(([toolId, category], index) => {
    const pick = index < correctCount ? category : category === 'ai' ? 'traditional' : 'ai'
    fireEvent.click(screen.getByTestId(`classify-tool-${toolId}-bucket-${pick}`))
    fireEvent.change(screen.getByTestId(`classify-tool-${toolId}-reason`), {
      target: { value: '从数据中识别模式' },
    })
  })
}

beforeEach(() => {
  window.localStorage.clear()
  mockOwner = OWNER_A
})

describe('OPS-082 A0-U1-L01 completion registration', () => {
  it('evaluation.passed (>=5/6 with reasons) registers for the exact owner', () => {
    render(<ClassifyLab />)
    answerAll(5)
    fireEvent.click(screen.getByTestId('classify-submit'))
    expect(screen.getByTestId('classify-result')).toHaveTextContent('通过：5/6')
    expect(readGuestProgress(OWNER_A).completedCourseIds).toEqual(['A0-U1-L01'])
    expect(readGuestProgress(OWNER_B).completedCourseIds).toEqual([])
  })

  it('not passed does not register; counter/creative are not gates', () => {
    render(<ClassifyLab />)
    answerAll(4)
    fireEvent.click(screen.getByTestId('classify-submit'))
    expect(screen.getByTestId('classify-result')).toHaveTextContent('未通过：4/6')
    expect(readGuestProgress(OWNER_A).completedCourseIds).toEqual([])
  })

  it('owner switch drops stale judgment and never cross-registers', () => {
    const { rerender } = render(<ClassifyLab />)
    answerAll(6)
    fireEvent.click(screen.getByTestId('classify-submit'))
    expect(readGuestProgress(OWNER_A).completedCourseIds).toEqual(['A0-U1-L01'])
    mockOwner = OWNER_B
    rerender(<ClassifyLab />)
    expect(screen.queryByTestId('classify-result')).toBeNull()
    expect(readGuestProgress(OWNER_B).completedCourseIds).toEqual([])
  })
})
