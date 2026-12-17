import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { emptyStoryDraft as emptyL01Draft } from './g1-u1-l01-draft'
import { StoryEditorSlot } from './g1-u1-l01-slot'
import { emptyStoryDraft as emptyL02Draft } from './g1-u1-l02-draft'
import { TurnTakingEditorSlot } from './g1-u1-l02-slot'
import { emptyStoryDraft } from './story-draft'
import { StoryLessonEditorSlot } from './story-lesson-slot'
import { getStoryLesson } from './story-registry'

vi.mock('@/features/lessons/blockly/blockly-workspace', () => ({
  BlocklyWorkspace: () => <div data-testid="mock-blockly" />,
}))

afterEach(() => {
  cleanup()
})

describe('G1 story finished state', () => {
  it('generic slot shows completion above the canvas with replay and next-lesson actions', async () => {
    const lesson = getStoryLesson('G1-U1-L03')!
    const onChange = vi.fn()
    render(
      <StoryLessonEditorSlot
        lessonId={lesson.id}
        initial={{ ...emptyStoryDraft(lesson), stepIndex: lesson.steps.length - 1, finished: true }}
        onChange={onChange}
        editable
        v3
      />,
    )
    const panel = await screen.findByTestId('story-finished-panel')
    expect(panel).toHaveTextContent('全部真的跑通了')
    // 面板在画布之前（中栏顶部），不是埋在编辑区底部。
    const canvas = await screen.findByTestId('mock-blockly')
    expect(panel.compareDocumentPosition(canvas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByTestId('story-next-lesson')).toHaveAttribute(
      'href',
      '/learn/catalog/G1-U1-L04',
    )
    expect(screen.getByTestId('story-back-to-catalog')).toHaveAttribute(
      'href',
      '/learn/catalog/G1-U1-L03',
    )

    fireEvent.click(screen.getByTestId('story-replay-lesson'))
    expect(screen.queryByTestId('story-finished-panel')).not.toBeNull() // OPS-100 重玩保留完成态
    const last = onChange.mock.calls.at(-1)?.[0] as { stepIndex: number; finished?: boolean }
    expect(last.stepIndex).toBe(0)
    expect(last.finished).toBe(false)
  })

  it('L01 slot fills the mission column and offers replay plus next lesson', async () => {
    const onChange = vi.fn()
    render(
      <StoryEditorSlot
        lessonId="G1-U1-L01"
        initial={{ ...emptyL01Draft(), finished: true }}
        onChange={onChange}
        editable
        v3
      />,
    )
    expect(await screen.findByTestId('g1-u1-l01-finished')).toHaveTextContent('只保存在本机')
    expect(screen.getByTestId('g1-u1-l01-finished-mission')).toHaveTextContent('本课已完成')
    expect(screen.getByTestId('g1-u1-l01-next-lesson')).toHaveAttribute(
      'href',
      '/learn/catalog/G1-U1-L02',
    )

    fireEvent.click(screen.getByTestId('g1-u1-l01-replay-build-opening'))
    expect(screen.queryByTestId('g1-u1-l01-finished')).toBeNull()
    const last = onChange.mock.calls.at(-1)?.[0] as { finished?: boolean }
    expect(last.finished).toBe(false)
  })

  it('L02 slot fills mission/steps columns and offers replay plus next lesson', async () => {
    const onChange = vi.fn()
    render(
      <TurnTakingEditorSlot
        lessonId="G1-U1-L02"
        initial={{ ...emptyL02Draft(), finished: true }}
        onChange={onChange}
        editable
        v3
      />,
    )
    expect(await screen.findByTestId('g1-u1-l02-finished')).toHaveTextContent('只保存在本机')
    expect(screen.getByTestId('g1-u1-l02-finished-mission')).toHaveTextContent('本课已完成')
    expect(screen.getByTestId('g1-u1-l02-next-lesson')).toHaveAttribute(
      'href',
      '/learn/catalog/G1-U1-L03',
    )
    const stepButtons = screen.getAllByTestId(/^g1-u1-l02-finished-step-/)
    expect(stepButtons.length).toBeGreaterThan(0)

    fireEvent.click(screen.getAllByTestId(/^g1-u1-l02-replay-/)[0])
    expect(screen.queryByTestId('g1-u1-l02-finished')).toBeNull()
    const last = onChange.mock.calls.at(-1)?.[0] as { finished?: boolean }
    expect(last.finished).toBe(false)
  })
})
