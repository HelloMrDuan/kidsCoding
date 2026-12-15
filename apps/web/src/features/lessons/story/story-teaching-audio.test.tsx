import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { G1_U1_L01_STORY_LESSON, G1_U1_L02_STORY_LESSON } from '@/content/curriculum/g1-u1-story-lessons'
import { coachAudioIndex } from '@/features/lessons/voice/coach-audio'
import { speakableText } from '@/features/lessons/voice/speakable-text'

import { emptyStoryDraft as emptyL01Draft } from './g1-u1-l01-draft'
import { StoryEditorSlot } from './g1-u1-l01-slot'
import { emptyStoryDraft as emptyL02Draft } from './g1-u1-l02-draft'
import { TurnTakingEditorSlot } from './g1-u1-l02-slot'
import { emptyStoryDraft } from './story-draft'
import { StoryLessonEditorSlot } from './story-lesson-slot'
import { getStoryLesson } from './story-registry'
import { PracticeHintCoachContext } from '@/features/lessons/workspace/practice-hint-coach'

vi.mock('@/features/lessons/blockly/blockly-workspace', () => ({
  BlocklyWorkspace: () => <div data-testid="mock-blockly" />,
}))

class Utterance {
  voice?: SpeechSynthesisVoice
  onstart?: () => void
  onerror?: () => void

  constructor(readonly text: string) {}
}

const localVoices = [
  { name: 'Xiaoxiao', lang: 'zh-CN', localService: true },
  { name: 'Xiaoyi', lang: 'zh-CN', localService: true },
]

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('OPS-093 G1 classroom teaching audio', () => {
  it.each([
    ['g1-u1-l01', G1_U1_L01_STORY_LESSON, StoryEditorSlot, emptyL01Draft()],
    ['g1-u1-l02', G1_U1_L02_STORY_LESSON, TurnTakingEditorSlot, emptyL02Draft()],
  ] as const)('%s static clips stop on step switch and reflection failure can retry', async (testId, lesson, Slot, initial) => {
    const instances: Array<{ file: string; pause: ReturnType<typeof vi.fn>; onplaying?: () => void; onerror?: () => void }> = []
    vi.stubGlobal('Audio', class {
      pause = vi.fn()
      onplaying?: () => void
      onerror?: () => void
      play() { return Promise.resolve() }
      removeAttribute() {}
      load() {}
      constructor(readonly file: string) { instances.push(this) }
    })
    const speak = vi.fn<(utterance: Utterance) => void>((utterance) => utterance.onstart?.())
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('speechSynthesis', { getVoices: () => localVoices, speak, cancel: vi.fn() })
    render(<Slot lessonId={lesson.id} initial={initial} onChange={vi.fn()} editable v3 />)
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByText('本关指引与积木顺序'))
    expect(screen.queryByTestId(`${testId}-read-reflection`)).toBeNull()
    expect(screen.queryByTestId(`${testId}-read-creative`)).toBeNull()

    const clipFor = (text: string) => coachAudioIndex.entries.find((e) => e.text === speakableText(text))!
    const predict = screen.getByTestId(`${testId}-read-predict`)
    fireEvent.click(predict)
    expect(predict).toHaveAttribute('data-audio-source', 'static')
    expect(instances.at(-1)!.file).toBe(clipFor(lesson.steps[0].predict).file)
    act(() => instances.at(-1)!.onplaying?.())
    expect(predict).toHaveAttribute('data-readaloud-state', 'playing')
    const pausesAtStart = instances.at(-1)!.pause.mock.calls.length

    // 切关必须停止当前静态配音，不让上一关声音带到下一关。
    const creative = lesson.steps.find((step) => step.kind === 'creative')!
    fireEvent.click(screen.getByTestId(`${testId}-goto-${creative.id}`))
    expect(instances[0].pause.mock.calls.length).toBeGreaterThan(pausesAtStart)
    const creativeButton = screen.getByTestId(`${testId}-read-creative`)
    fireEvent.click(creativeButton)
    expect(creativeButton).toHaveAttribute('data-audio-source', 'static')
    expect(instances.at(-1)!.file).toBe(clipFor(creative.creative!.prompt).file)

    fireEvent.click(screen.getByTestId(`${testId}-goto-review`))
    const reflection = screen.getByTestId(`${testId}-read-reflection`)
    // 固定预期：L01/L02 完成回顾问题均有 OPS-096 静态配音（audioKey 精确命中），
    // 不以索引存在与否动态决定通过条件；C1 浏览器朗读仅用于无静态配音的动态文案。
    const reflectionClip = coachAudioIndex.entries.find((e) => e.audioKey === `${lesson.id}/review/question`)!
    expect(reflectionClip.text).toBe(speakableText(lesson.reflection.question))
    fireEvent.click(reflection)
    expect(reflection).toHaveAttribute('data-audio-source', 'static')
    expect(instances.at(-1)!.file).toBe(reflectionClip.file)
    // 静态配音失败自动降级浏览器朗读同一文案；浏览器也失败时显示 failed 并可重试。
    act(() => instances.at(-1)!.onerror?.())
    expect(speak).toHaveBeenCalledTimes(1)
    expect(speak.mock.lastCall?.[0]?.text).toBe(speakableText(lesson.reflection.question))
    expect(reflection).toHaveAttribute('data-readaloud-state', 'playing')
    act(() => speak.mock.lastCall?.[0]?.onerror?.())
    expect(reflection).toHaveAttribute('data-readaloud-state', 'failed')
    const beforeRetry = instances.length
    fireEvent.click(reflection)
    expect(instances.length).toBe(beforeRetry + 1)
    expect(instances.at(-1)!.file).toBe(reflectionClip.file)
    act(() => instances.at(-1)!.onplaying?.())
    expect(reflection).toHaveAttribute('data-readaloud-state', 'playing')
  })

  it('uses the matching frozen question and hint recordings in the generic review', async () => {
    const loaded: string[] = []
    vi.stubGlobal('Audio', class {
      play() { return Promise.resolve() }
      pause() {}
      removeAttribute() {}
      load() {}
      constructor(file: string) { loaded.push(file) }
    })
    const lesson = getStoryLesson('G1-U3-L06')!
    const stepIndex = lesson.steps.findIndex((step) => step.kind === 'review')
    const step = lesson.steps[stepIndex]
    render(<StoryLessonEditorSlot lessonId={lesson.id} initial={{ ...emptyStoryDraft(lesson), stepIndex }} onChange={vi.fn()} editable v3 />)
    await screen.findByTestId('mock-blockly')
    const details = screen.getByTestId('story-editor-details') as HTMLDetailsElement
    expect(details.open).toBe(false)
    fireEvent.click(screen.getByText('本关指引、积木顺序与调整'))
    expect(screen.getByTestId('story-reflection')).toHaveTextContent(step.reflection!.question)
    expect(screen.getByTestId('story-step-guide')).toHaveTextContent(step.hints[0])

    const expectedClips = [
      ['story-read-reflection', 'question', step.reflection!.question, 'xiaoyi'],
      ['story-read-hint-1', 'hint-1', step.hints[0], 'xiaoxiao'],
    ] as const
    for (const [testId, suffix, text, speaker] of expectedClips) {
      const clip = coachAudioIndex.entries.find(({ audioKey }) => audioKey === `${lesson.id}/${step.id}/${suffix}`)
      expect(clip).toMatchObject({ text: speakableText(text), speaker })
      const button = screen.getByTestId(testId)
      fireEvent.click(button)
      expect(button).toHaveAttribute('data-audio-source', 'static')
      expect(loaded.at(-1)).toBe(clip!.file)
    }
    expect(loaded).toHaveLength(2)
    expect(screen.getByTestId('story-read-reflection')).toHaveAttribute('data-readaloud-state', 'stopped')
  })

  it('OPS-093: G1-U1-L01 independent practice shows the tiered hint card with read-aloud', async () => {
    const speak = vi.fn<(utterance: Utterance) => void>((utterance) => utterance.onstart?.())
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('speechSynthesis', { getVoices: () => localVoices, speak, cancel: vi.fn() })
    const hints = ['练习提示一', '练习提示二', '练习提示三'] as const
    render(
      <PracticeHintCoachContext.Provider value={{ key: 'ex-1', title: '独立练习', hints }}>
        <StoryEditorSlot lessonId="G1-U1-L01" initial={emptyL01Draft()} onChange={vi.fn()} editable v3 />
      </PracticeHintCoachContext.Provider>,
    )
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('practice-step-coach-show'))
    expect(screen.getByTestId('practice-step-coach-hint-1')).toHaveTextContent('练习提示一')
    fireEvent.click(screen.getByTestId('practice-step-coach-read-hint-1'))
    expect(speak.mock.lastCall?.[0]?.text).toBe('练习提示一')
    expect(screen.getByTestId('practice-step-coach-read-hint-1')).toHaveAttribute('data-readaloud-state', 'playing')
  })
})
