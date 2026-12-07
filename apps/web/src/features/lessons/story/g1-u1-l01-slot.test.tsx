import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { emptyStoryDraft } from './g1-u1-l01-draft'
import { buildStoryJudgment, judgeStoryProgram } from './g1-u1-l01-judging'
import { StoryEditorSlot } from './g1-u1-l01-slot'
import type { EditorSlotProps } from '@/features/lessons/workspace/workspace-slots'

/**
 * 插槽单测：BlocklyWorkspace 在 jsdom 里无法 inject（见 route-adapter
 * 实例测试的同款说明），此处只 mock 编辑面本身——mock 按 props.blocks
 * 展示当前程序，并提供两个按钮模拟快照变化；判定、完成门控、复盘、
 * 错误实验流转等插槽逻辑保持真实。
 */
vi.mock('@/features/lessons/blockly/blockly-workspace', () => ({
  BlocklyWorkspace: ({
    blocks,
    onSnapshotChange,
  }: {
    blocks: unknown[]
    onSnapshotChange: (blocks: unknown[]) => void
  }) => (
    <div data-testid="mock-blockly" data-blocks={JSON.stringify(blocks)}>
      <button
        type="button"
        data-testid="mock-snapshot-pass"
        onClick={() =>
          onSnapshotChange([
            { type: 'when_start' },
            { type: 'say_line', line: 'opening' },
            { type: 'move_right' },
          ])
        }
      >
        模拟通过程序
      </button>
      <button
        type="button"
        data-testid="mock-snapshot-move-only"
        onClick={() => onSnapshotChange([{ type: 'when_start' }, { type: 'move_right' }])}
      >
        模拟只有移动
      </button>
    </div>
  ),
}))

afterEach(() => {
  cleanup()
})

function fakeShell(overrides: Partial<EditorSlotProps['shell']> = {}): EditorSlotProps['shell'] {
  return {
    run: vi.fn(),
    stop: vi.fn(),
    save: vi.fn(),
    running: false,
    saveState: 'unsaved',
    judgment: null,
    ...overrides,
  }
}

function renderSlot(shell = fakeShell()) {
  const onChange = vi.fn()
  const utils = render(
    <StoryEditorSlot lessonId="G1-U1-L01" initial={emptyStoryDraft()} onChange={onChange} editable shell={shell} />,
  )
  return { ...utils, onChange, shell }
}

describe('StoryEditorSlot (mocked Blockly surface)', () => {
  it('shows step 1 and completes thinking steps without a run', async () => {
    const { onChange } = renderSlot()
    await screen.findByTestId('mock-blockly')
    expect(screen.getByTestId('g1-u1-l01-step-progress')).toHaveTextContent('第 1 / 7 关')
    expect(screen.getByTestId('g1-u1-l01-step-title')).toHaveTextContent('引导：观察与预测')
    expect(screen.getByTestId('g1-u1-l01-predict-choice-0')).toHaveTextContent('先打招呼，再移动')
    fireEvent.click(screen.getByTestId('g1-u1-l01-predict-choice-0'))
    expect(screen.getByTestId('g1-u1-l01-predict-choice-0')).toHaveAttribute('data-chosen', 'true')
    fireEvent.click(screen.getByTestId('g1-u1-l01-complete-step'))
    const last = onChange.mock.calls.at(-1)?.[0] as { stepIndex: number }
    expect(last.stepIndex).toBe(1)
    expect(screen.getByTestId('g1-u1-l01-step-title')).toHaveTextContent('设计：拆解与设计')
  })

  it('OPS-080 offers read-aloud for the current step task', async () => {
    renderSlot()
    await screen.findByTestId('mock-blockly')
    // jsdom has no speech engine and L01 has no static clip: the button must
    // still be present (disabled, with the reason) instead of vanishing.
    const button = screen.getByTestId('g1-u1-l01-read-task')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-readaloud-state', 'unavailable')
    expect(screen.getByTestId('g1-u1-l01-read-task-unavailable')).toHaveTextContent('这台设备暂时不能朗读')
  })

  it('records a pass from the shell judgment and shows the run log', async () => {
    const onJudgment = vi.fn()
    const { onChange, rerender } = renderSlot()
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-build-opening'))
    fireEvent.click(screen.getByTestId('mock-snapshot-pass'))
    const afterEdit = onChange.mock.calls.at(-1)?.[0] as { programs: Record<string, unknown[]> }
    expect(afterEdit.programs['build-opening']).toHaveLength(3)
    const judgment = buildStoryJudgment(
      judgeStoryProgram([
        { type: 'when_start' },
        { type: 'say_line', line: 'opening' },
        { type: 'move_right' },
      ]),
    )
    rerender(
      <StoryEditorSlot
        lessonId="G1-U1-L01"
        initial={emptyStoryDraft()}
        onChange={onChange}
        editable
        onJudgment={onJudgment}
        shell={fakeShell({ judgment })}
      />,
    )
    const afterJudgment = onChange.mock.calls.at(-1)?.[0] as { passed: string[] }
    expect(afterJudgment.passed).toContain('build-opening')
    // E1 实测竞态：persist 经外壳 onChange 会清掉正显示的判定，插槽须经
    // OPS-025 的 onJudgment 把同一判定对象原样再上报一次，外壳才留得住结论。
    expect(onJudgment).toHaveBeenCalledWith(judgment)
    expect(screen.getByTestId('g1-u1-l01-run-log')).toHaveTextContent('狐狸说：欢迎来到森林剧场')
    expect(screen.getByTestId('g1-u1-l01-run-log')).toHaveTextContent('狐狸移动到100')
  })

  it('runs the error lab: move-only is observed first, then the fix passes', async () => {
    const { onChange, rerender } = renderSlot()
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-error-lab'))
    expect(screen.getByTestId('g1-u1-l01-step-title')).toHaveTextContent('错误实验：边界与修复')
    // OPS-078: completing a step now requires its prediction first.
    fireEvent.click(screen.getByTestId('g1-u1-l01-predict-choice-0'))
    fireEvent.click(screen.getByTestId('mock-snapshot-move-only'))
    const failJudgment = buildStoryJudgment(
      judgeStoryProgram([{ type: 'when_start' }, { type: 'move_right' }]),
    )
    rerender(
      <StoryEditorSlot
        lessonId="G1-U1-L01"
        initial={emptyStoryDraft()}
        onChange={onChange}
        editable
        shell={fakeShell({ judgment: failJudgment })}
      />,
    )
    const afterFail = onChange.mock.calls.at(-1)?.[0] as { observed: string[]; mistakes: string[] }
    expect(afterFail.observed).toContain('error-lab')
    expect(afterFail.mistakes).toContain('move_only')
    // Completing the error lab before observing is blocked; after observing,
    // a pass (not yet recorded) still blocks completion.
    fireEvent.click(screen.getByTestId('g1-u1-l01-complete-step'))
    expect(screen.getByTestId('g1-u1-l01-notice')).toHaveTextContent('先按“运行”')
    fireEvent.click(screen.getByTestId('mock-snapshot-pass'))
    const passJudgment = buildStoryJudgment(
      judgeStoryProgram([
        { type: 'when_start' },
        { type: 'say_line', line: 'opening' },
        { type: 'move_right' },
      ]),
    )
    rerender(
      <StoryEditorSlot
        lessonId="G1-U1-L01"
        initial={emptyStoryDraft()}
        onChange={onChange}
        editable
        shell={fakeShell({ judgment: passJudgment })}
      />,
    )
    const afterPass = onChange.mock.calls.at(-1)?.[0] as { passed: string[] }
    expect(afterPass.passed).toContain('error-lab')
  })

  it('review step records the reflection answer and finishes the lesson', async () => {
    const { onChange } = renderSlot()
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-review'))
    fireEvent.click(screen.getByTestId('g1-u1-l01-reflection-option-0'))
    expect(screen.getByTestId('g1-u1-l01-reflection-result')).toHaveAttribute('data-correct', 'true')
    const afterReflection = onChange.mock.calls.at(-1)?.[0] as { reflection?: number }
    expect(afterReflection.reflection).toBe(0)
    fireEvent.click(screen.getByTestId('g1-u1-l01-complete-step'))
    expect(await screen.findByTestId('g1-u1-l01-finished')).toHaveTextContent('只保存在本机')
    fireEvent.click(screen.getByTestId('g1-u1-l01-replay-build-opening'))
    expect(screen.getByTestId('g1-u1-l01-step-title')).toHaveTextContent('搭建：编码与搭建')
  })

  it('OPS-078: completing step 1 without a prediction is blocked', async () => {
    const { onChange } = renderSlot()
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-complete-step'))
    expect(screen.getByTestId('g1-u1-l01-notice')).toHaveTextContent('先选一个预测，再完成这一关。')
    expect(onChange.mock.calls.some((call) => (call[0] as { stepIndex: number }).stepIndex === 1)).toBe(false)
    expect(screen.getByTestId('g1-u1-l01-step-title')).toHaveTextContent('引导：观察与预测')
  })

  it('OPS-078: switching steps calls shell.resetStage so old bubbles do not carry over', async () => {
    const resetStage = vi.fn()
    renderSlot(fakeShell({ resetStage }))
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-build-opening'))
    expect(resetStage).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('g1-u1-l01-step-title')).toHaveTextContent('搭建：编码与搭建')
  })

  it('OPS-078 HOLD: switching steps resets the stage but keeps the child’s work and progress', async () => {
    const resetStage = vi.fn()
    const onChange = vi.fn()
    render(
      <StoryEditorSlot
        lessonId="G1-U1-L01"
        initial={{
          ...emptyStoryDraft(),
          stepIndex: 2,
          programs: {
            'build-opening': [
              { type: 'when_start' },
              { type: 'say_line', line: 'opening' },
              { type: 'move_right' },
            ],
          },
          passed: ['look-predict', 'design-order'],
        }}
        onChange={onChange}
        editable
        shell={fakeShell({ resetStage })}
      />,
    )
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-error-lab'))
    expect(resetStage).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('g1-u1-l01-step-title')).toHaveTextContent('错误实验：边界与修复')
    const last = onChange.mock.calls.at(-1)?.[0] as {
      stepIndex: number
      programs: Record<string, unknown[]>
      passed: string[]
    }
    expect(last.stepIndex).toBe(4)
    expect(last.programs['build-opening']).toHaveLength(3)
    expect(last.passed).toEqual(['look-predict', 'design-order'])
  })

  it('OPS-078: the prediction is judged against the run, not just noted', async () => {
    const { onChange, rerender } = renderSlot()
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-error-lab'))
    fireEvent.click(screen.getByTestId('g1-u1-l01-predict-choice-0'))
    fireEvent.click(screen.getByTestId('mock-snapshot-move-only'))
    const failJudgment = buildStoryJudgment(
      judgeStoryProgram([{ type: 'when_start' }, { type: 'move_right' }]),
    )
    rerender(
      <StoryEditorSlot
        lessonId="G1-U1-L01"
        initial={emptyStoryDraft()}
        onChange={onChange}
        editable
        shell={fakeShell({ judgment: failJudgment })}
      />,
    )
    const right = screen.getByTestId('g1-u1-l01-predict-result')
    expect(right).toHaveAttribute('data-correct', 'true')
    expect(right).toHaveTextContent('猜对了')
    fireEvent.click(screen.getByTestId('g1-u1-l01-predict-choice-1'))
    const wrong = screen.getByTestId('g1-u1-l01-predict-result')
    expect(wrong).toHaveAttribute('data-correct', 'false')
    expect(wrong).toHaveTextContent('猜错了')
  })

  it('OPS-078: the review answer says right or wrong at once, and a wrong answer blocks completion', async () => {
    const { onChange } = renderSlot()
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-review'))
    fireEvent.click(screen.getByTestId('g1-u1-l01-reflection-option-1'))
    const wrong = screen.getByTestId('g1-u1-l01-reflection-result')
    expect(wrong).toHaveAttribute('data-correct', 'false')
    expect(wrong).toHaveTextContent('还不对')
    fireEvent.click(screen.getByTestId('g1-u1-l01-complete-step'))
    expect(screen.getByTestId('g1-u1-l01-notice')).toHaveTextContent('请选择能解释这场演出为什么成功的答案。')
    expect(onChange.mock.calls.some((call) => (call[0] as { finished?: boolean }).finished === true)).toBe(false)
    fireEvent.click(screen.getByTestId('g1-u1-l01-reflection-option-0'))
    expect(screen.getByTestId('g1-u1-l01-reflection-result')).toHaveTextContent('答对了')
  })

  it('OPS-078: entering review does not persist the starter snapshot as a change', async () => {
    const { onChange } = renderSlot()
    await screen.findByTestId('mock-blockly')
    fireEvent.click(screen.getByTestId('g1-u1-l01-goto-review'))
    const callsAfterEnter = onChange.mock.calls.length
    // The mock's “pass” program is exactly the review starter (OPENING):
    // rebuilding it must not count as an edit, or the save state flips.
    fireEvent.click(screen.getByTestId('mock-snapshot-pass'))
    expect(onChange.mock.calls.length).toBe(callsAfterEnter)
  })

  it('rejects a foreign-lesson import on mount and echoes back a G1 draft', async () => {
    const onChange = vi.fn()
    render(
      <StoryEditorSlot
        lessonId="G1-U1-L01"
        initial={{ version: 1, lessonId: 'G1-U1-L02', stepIndex: 0, programs: {}, passed: [], mistakes: [], observed: [] }}
        onChange={onChange}
        editable
        shell={fakeShell()}
      />,
    )
    await screen.findByTestId('mock-blockly')
    expect(screen.getByTestId('g1-u1-l01-notice')).toHaveTextContent('属于其他课节，已拒绝')
    expect(onChange).toHaveBeenCalled()
    const echoed = onChange.mock.calls.at(-1)?.[0] as { lessonId?: string; version?: number }
    expect(echoed.lessonId).toBe('G1-U1-L01')
    expect(echoed.version).toBe(1)
  })

  it('keeps only a compact step header above the canvas (Gate 1 layout lock)', async () => {
    // 画布 Gate 1（平板 ≥300px、手机 ≥220px）：画布上方只留一行紧凑步骤行，
    // 指导、预测、关间导航移到画布下方。DOM 顺序即渲染顺序，锁住它，
    // 防止后人把指导区搬回画布上方导致首屏画布不足。
    renderSlot()
    await screen.findByTestId('mock-blockly')
    const header = screen.getByTestId('g1-u1-l01-step-header')
    const canvas = screen.getByTestId('mock-blockly')
    const guide = screen.getByTestId('g1-u1-l01-step-guide')
    expect(header.compareDocumentPosition(canvas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(canvas.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(header).toContainElement(screen.getByTestId('g1-u1-l01-complete-step'))
    expect(guide).toContainElement(screen.getByTestId('g1-u1-l01-instruction'))
    expect(guide).toContainElement(screen.getByTestId('g1-u1-l01-goto-review'))
  })
})
