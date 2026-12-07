import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DEMO_A } from './demo-contracts'
import { LessonWorkspace } from './lesson-workspace'
import type { EngineAdapter, EngineState, RunEvent, SlotRunAdapter } from './workspace-adapters'
import type { EditorSlotProps, ShellControl } from './workspace-slots'

/**
 * OPS-078 HOLD 切关测试（ChatGPT 首次完整复审，2026-12-06）：
 * lesson-workspace.tsx 的 resetStage 只向 blocklyV3 提供，旧 full chrome
 * 故事课堂（story-lab，不带 studioLayout）调用不到该能力——三个故事插槽
 * 的 goToStep 都调 shell?.resetStage?.()，切关时上一关的气泡与运行态带
 * 到了新关。修复：resetStage 只以“外壳有没有可调的 adapter reset”为准，
 * 不再以 blocklyV3 设门。本文件锁定该接线：旧课堂拿到 resetStage、调它
 * 确实复位舞台、无 reset 的适配器不拿到死控制、V3 路径不受影响。
 * 插槽侧的调用已有 g1-u1-l01-slot.test.tsx 的 OPS-078 切关用例覆盖；
 * 复位不丢作品/进度由同一文件的 HOLD 用例覆盖（切关后草稿原样保留）。
 */

/** Minimal imperative adapter: never mounted for slot courses. */
class DummyAdapter implements EngineAdapter {
  mount() {}
  unmount() {}
  loadScript() {}
  getScript() {
    return []
  }
  run() {}
  stop() {}
  getState(): EngineState {
    return { x: 0, score: 0, running: false, frames: 0 }
  }
}

/** Slot run adapter with reset: runs until stop()/reset() is called. */
class ResettableSlotRun implements SlotRunAdapter {
  onEvent: ((e: RunEvent) => void) | null = null
  running = false
  stopped = 0
  resets = 0

  runProgram(_program: unknown, onEvent: (e: RunEvent) => void) {
    this.running = true
    this.onEvent = onEvent
  }

  stop() {
    this.running = false
    this.stopped += 1
  }

  reset() {
    this.stop()
    this.resets += 1
  }

  getState(): EngineState {
    return { x: 0, score: 0, running: this.running, frames: 0 }
  }
}

/** Slot run adapter without reset: same shape minus the optional reset. */
class NoResetSlotRun implements SlotRunAdapter {
  onEvent: ((e: RunEvent) => void) | null = null
  running = false
  stopped = 0

  runProgram(_program: unknown, onEvent: (e: RunEvent) => void) {
    this.running = true
    this.onEvent = onEvent
  }

  stop() {
    this.running = false
    this.stopped += 1
  }

  getState(): EngineState {
    return { x: 0, score: 0, running: this.running, frames: 0 }
  }
}

/** Probe slot: only the run button and the live running label. */
function ProbeSlot(props: EditorSlotProps) {
  const shell = props.shell
  return (
    <div data-testid="ws-probe-slot">
      <span data-testid="ws-probe-running">{shell?.running ? '运行中' : '未运行'}</span>
      <button type="button" data-testid="ws-probe-run" onClick={() => shell?.run()}>
        槽位运行
      </button>
    </div>
  )
}

function lastControl(onShellControl: ReturnType<typeof vi.fn>) {
  const calls = onShellControl.mock.calls
  return calls.at(-1)?.[0] as ShellControl | undefined
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
})

describe('OPS-078 HOLD: ShellControl.resetStage reaches the old full chrome classroom', () => {
  it('old full chrome: resetStage is provided when the run adapter implements reset', () => {
    const runAdapter = new ResettableSlotRun()
    const onShellControl = vi.fn()
    render(
      <LessonWorkspace
        contract={DEMO_A.contract}
        adapter={new DummyAdapter()}
        initialScript={{ items: ['initial'] }}
        editorSlot={ProbeSlot}
        runAdapter={runAdapter}
        onShellControl={onShellControl}
      />,
    )
    expect(lastControl(onShellControl)?.resetStage).toBeTypeOf('function')
  })

  it('old full chrome: calling resetStage stops the live run, resets the adapter and clears running', () => {
    const runAdapter = new ResettableSlotRun()
    const onShellControl = vi.fn()
    render(
      <LessonWorkspace
        contract={DEMO_A.contract}
        adapter={new DummyAdapter()}
        initialScript={{ items: ['initial'] }}
        editorSlot={ProbeSlot}
        runAdapter={runAdapter}
        onShellControl={onShellControl}
      />,
    )
    fireEvent.click(screen.getByTestId('ws-probe-run'))
    expect(screen.getByTestId('ws-probe-running')).toHaveTextContent('运行中')
    act(() => {
      lastControl(onShellControl)?.resetStage?.()
    })
    expect(runAdapter.resets).toBe(1)
    // The shell stops the live run first (handleRunStop), then the
    // adapter's own reset stops again defensively — both are idempotent,
    // so the count is at least one, not exactly one.
    expect(runAdapter.stopped).toBeGreaterThanOrEqual(1)
    expect(runAdapter.running).toBe(false)
    expect(screen.getByTestId('ws-probe-running')).toHaveTextContent('未运行')
  })

  it('old full chrome: resetStage is absent when the run adapter has no reset (no dead control)', () => {
    const runAdapter = new NoResetSlotRun()
    const onShellControl = vi.fn()
    render(
      <LessonWorkspace
        contract={DEMO_A.contract}
        adapter={new DummyAdapter()}
        initialScript={{ items: ['initial'] }}
        editorSlot={ProbeSlot}
        runAdapter={runAdapter}
        onShellControl={onShellControl}
      />,
    )
    expect(lastControl(onShellControl)?.resetStage).toBeUndefined()
  })

  it('blocklyV3: resetStage is still provided (regression lock)', () => {
    const runAdapter = new ResettableSlotRun()
    const onShellControl = vi.fn()
    render(
      <LessonWorkspace
        contract={DEMO_A.contract}
        adapter={new DummyAdapter()}
        initialScript={{ items: ['initial'] }}
        editorSlot={ProbeSlot}
        runAdapter={runAdapter}
        chrome="studio"
        studioLayout="blockly-v3"
        onShellControl={onShellControl}
      />,
    )
    expect(lastControl(onShellControl)?.resetStage).toBeTypeOf('function')
  })
})
