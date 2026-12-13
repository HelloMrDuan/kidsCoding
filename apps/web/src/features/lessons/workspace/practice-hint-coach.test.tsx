import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PracticeHintCoachCard, PracticeHintCoachContext, practiceHintStepCoach, type PracticeHintCoach } from './practice-hint-coach'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const HINTS: [string, string, string] = ['先看看兔子和狐狸谁先开口。', '两句话之间要换一位朋友说。', '拖入“切换到另一位朋友”，再接“说一句话”。']
const value = (key = 'G1-U1-L02/basic', title = '兔子先问好'): PracticeHintCoach => ({ key, title, hints: HINTS })

function renderCard(coach: PracticeHintCoach | null) {
  return render(
    <PracticeHintCoachContext.Provider value={coach}>
      <PracticeHintCoachCard />
    </PracticeHintCoachContext.Provider>,
  )
}

describe('OPS-088 PracticeHintCoachCard（V3 练习任务栏三级提示入口）', () => {
  it('没有练习 context（正式课堂）时什么都不渲染', () => {
    const { container } = renderCard(null)
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByTestId('practice-step-coach')).toBeNull()
  })

  it('默认折叠：只有入口按钮，三层提示原文都不显示', () => {
    renderCard(value())
    expect(screen.getByTestId('practice-step-coach')).toBeInTheDocument()
    expect(screen.getByTestId('practice-step-coach-show')).toHaveTextContent('卡住了？看提示')
    for (const hint of HINTS) expect(screen.getByTestId('practice-step-coach')).not.toHaveTextContent(hint)
    expect(screen.queryByTestId('practice-step-coach-more')).toBeNull()
  })

  it('按需逐级展开：每次只多揭示下一层，看完不再给更多', () => {
    renderCard(value())
    const card = screen.getByTestId('practice-step-coach')

    fireEvent.click(screen.getByTestId('practice-step-coach-show'))
    expect(screen.getByTestId('practice-step-coach-hint-1')).toHaveTextContent(`第 1 层提示：${HINTS[0]}`)
    expect(card).not.toHaveTextContent(HINTS[1])
    expect(card).not.toHaveTextContent(HINTS[2])

    fireEvent.click(screen.getByTestId('practice-step-coach-more'))
    expect(screen.getByTestId('practice-step-coach-hint-2')).toHaveTextContent(`第 2 层提示：${HINTS[1]}`)
    expect(card).not.toHaveTextContent(HINTS[2])

    fireEvent.click(screen.getByTestId('practice-step-coach-more'))
    expect(screen.getByTestId('practice-step-coach-hint-3')).toHaveTextContent(`第 3 层提示：${HINTS[2]}`)
    expect(screen.queryByTestId('practice-step-coach-more')).toBeNull()
    expect(card).toHaveTextContent('提示看完了，先自己试一试。')
  })

  it('换一道练习重新折叠，不把上一题已展开的层数带过去', () => {
    const view = renderCard(value('G1-U2-L01/basic'))
    fireEvent.click(screen.getByTestId('practice-step-coach-show'))
    expect(screen.getByTestId('practice-step-coach-hint-1')).toBeInTheDocument()
    view.rerender(
      <PracticeHintCoachContext.Provider value={value('G1-U2-L01/advanced')}>
        <PracticeHintCoachCard />
      </PracticeHintCoachContext.Provider>,
    )
    expect(screen.getByTestId('practice-step-coach-show')).toBeInTheDocument()
    expect(screen.queryByTestId('practice-step-coach-hint-1')).toBeNull()
  })

  it('OPS-093 reads only the revealed hint and stops it when the exercise changes', () => {
    class Utterance {
      constructor(readonly text: string) {}
    }
    const speak = vi.fn<(utterance: Utterance) => void>()
    const cancel = vi.fn()
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('speechSynthesis', { getVoices: () => [], speak, cancel })
    const { rerender } = renderCard(value())

    expect(screen.queryByTestId('practice-step-coach-read-hint-1')).toBeNull()
    fireEvent.click(screen.getByTestId('practice-step-coach-show'))
    expect(screen.queryByTestId('practice-step-coach-read-hint-2')).toBeNull()
    fireEvent.click(screen.getByTestId('practice-step-coach-read-hint-1'))
    expect(speak.mock.lastCall?.[0]?.text).toBe(HINTS[0])
    const cancelsAtStart = cancel.mock.calls.length
    fireEvent.click(screen.getByTestId('practice-step-coach-more'))
    expect(cancel.mock.calls.length).toBeGreaterThan(cancelsAtStart)
    expect(screen.queryByTestId('practice-step-coach-read-hint-1')).toBeNull()
    fireEvent.click(screen.getByTestId('practice-step-coach-read-hint-2'))
    expect(speak.mock.lastCall?.[0]?.text).toBe(HINTS[1])

    const cancelsBeforeSwitch = cancel.mock.calls.length
    const next: PracticeHintCoach = { ...value('G1-U1-L02/advanced'), hints: ['再用新动作演一次。', HINTS[1], HINTS[2]] }
    rerender(
      <PracticeHintCoachContext.Provider value={next}>
        <PracticeHintCoachCard />
      </PracticeHintCoachContext.Provider>,
    )
    expect(cancel.mock.calls.length).toBeGreaterThan(cancelsBeforeSwitch)
    expect(screen.queryByTestId('practice-step-coach-read-hint-2')).toBeNull()
    fireEvent.click(screen.getByTestId('practice-step-coach-show'))
    fireEvent.click(screen.getByTestId('practice-step-coach-read-hint-1'))
    expect(speak.mock.lastCall?.[0]?.text).toBe(next.hints[0])
  })

  it('教练模型与 Grid/Event 单关 guided 练习同一规则：学一学（回顾为想一想），三层原样', () => {
    expect(practiceHintStepCoach(value())).toEqual({ kind: 'learn', hints: HINTS })
    expect(practiceHintStepCoach(value('x', '回顾：对白顺序'))).toEqual({ kind: 'review', hints: HINTS })
    renderCard(value())
    expect(screen.getByTestId('practice-step-coach-kind')).toHaveTextContent('学一学')
  })
})
