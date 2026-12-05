import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { BlocklyStudioLayout, BlocklyStudioMission } from './blockly-studio-layout'

afterEach(cleanup)

describe('OPS-058 BlocklyStudioLayout mission panel', () => {
  it('renders the generic task body when the lesson supplies one', () => {
    render(
      <BlocklyStudioLayout mission={<p>整课任务</p>} editor={<div data-testid="editor" />} />,
    )
    expect(screen.getByTestId('v3-mission')).not.toHaveClass('is-slot-only')
    expect(screen.getByTestId('v3-mission-body')).toBeInTheDocument()
    expect(screen.getByTestId('ws-task-panel')).toHaveTextContent('整课任务')
  })

  it('omits the generic body for slot-owned lessons and keeps only the current-step portal', () => {
    render(
      <BlocklyStudioLayout
        mission={null}
        editor={
          <BlocklyStudioMission>
            <div data-testid="slot-step-card">当前这一关</div>
          </BlocklyStudioMission>
        }
      />,
    )
    expect(screen.getByTestId('v3-mission')).toHaveClass('is-slot-only')
    expect(screen.queryByTestId('v3-mission-body')).toBeNull()
    expect(screen.queryByTestId('ws-task-panel')).toBeNull()
    expect(screen.getByTestId('slot-step-card')).toHaveTextContent('当前这一关')
  })
})
