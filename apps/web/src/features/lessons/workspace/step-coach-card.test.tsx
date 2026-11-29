import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { StepCoachCard } from './step-coach-card'

afterEach(cleanup)

const COACH = {
  kind: 'solo' as const,
  question: '先猜一猜：小狐狸会停在哪里？',
  hints: ['第一层：看目标。', '第二层：数一数步数。', '第三层：先自己拼一次。'],
}

describe('OPS-058 StepCoachCard', () => {
  it('shows the teaching kind and thinking question, with every hint collapsed', () => {
    render(<StepCoachCard coach={COACH} />)
    expect(screen.getByTestId('step-coach')).toHaveAttribute('data-kind', 'solo')
    expect(screen.getByTestId('step-coach-kind')).toHaveTextContent('自己做')
    expect(screen.getByTestId('step-coach-question')).toHaveTextContent('小狐狸会停在哪里')
    expect(screen.getByTestId('step-coach-show')).toHaveTextContent('卡住了？看提示')
    for (let tier = 1; tier <= 3; tier += 1) {
      expect(screen.queryByTestId(`step-coach-hint-${tier}`)).toBeNull()
    }
  })

  it('reveals exactly one tier per click and never auto-opens the next one', () => {
    render(<StepCoachCard coach={COACH} />)
    fireEvent.click(screen.getByTestId('step-coach-show'))
    expect(screen.getByTestId('step-coach-hint-1')).toHaveTextContent('第一层')
    expect(screen.queryByTestId('step-coach-hint-2')).toBeNull()
    fireEvent.click(screen.getByTestId('step-coach-more'))
    expect(screen.getByTestId('step-coach-hint-2')).toHaveTextContent('第二层')
    expect(screen.queryByTestId('step-coach-hint-3')).toBeNull()
    fireEvent.click(screen.getByTestId('step-coach-more'))
    expect(screen.getByTestId('step-coach-hint-3')).toHaveTextContent('第三层')
    expect(screen.queryByTestId('step-coach-more')).toBeNull()
    expect(screen.getByText('提示看完了，先自己试一试。')).toBeInTheDocument()
  })

  it('remounting with a new step key resets the revealed tiers', () => {
    const { rerender } = render(<StepCoachCard key="step-1" coach={COACH} />)
    fireEvent.click(screen.getByTestId('step-coach-show'))
    expect(screen.getByTestId('step-coach-hint-1')).toBeInTheDocument()
    rerender(<StepCoachCard key="step-2" coach={{ ...COACH, hints: ['新一关的提示。'] }} />)
    expect(screen.queryByTestId('step-coach-hint-1')).toBeNull()
    expect(screen.getByTestId('step-coach-show')).toBeInTheDocument()
  })

  it('renders no hint button when the step has no hints', () => {
    render(<StepCoachCard coach={{ kind: 'learn', hints: [] }} />)
    expect(screen.getByTestId('step-coach-kind')).toHaveTextContent('学一学')
    expect(screen.queryByTestId('step-coach-hints')).toBeNull()
  })
})
