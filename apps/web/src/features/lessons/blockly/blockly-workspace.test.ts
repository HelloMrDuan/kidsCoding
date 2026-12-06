import * as Blockly from 'blockly'
import { describe, expect, it } from 'vitest'

import { clearWorkspaceKeepHat, deleteBlockKeepChain, replaceEmptyHats } from './blockly-workspace'
import { registerKidsBlocks } from './register-kids-blocks'

registerKidsBlocks()

function makeWorkspace(): Blockly.Workspace {
  return new Blockly.Workspace()
}

/** Create the blocks in order and connect them into one chain. */
function chain(workspace: Blockly.Workspace, types: string[]): Blockly.Block[] {
  const blocks = types.map((type) => workspace.newBlock(type))
  for (let i = 1; i < blocks.length; i += 1) {
    const prev = blocks[i - 1]
    const next = blocks[i]
    if (prev.nextConnection && next.previousConnection) {
      prev.nextConnection.connect(next.previousConnection)
    }
  }
  return blocks
}

/** Every top-level chain on the workspace, as a list of block types (sorted by head type, so headless creation order cannot flake the comparison). */
function programs(workspace: Blockly.Workspace): string[][] {
  return workspace
    .getTopBlocks(true)
    .map((top) => {
      const types = [top.type]
      let next = top.getNextBlock()
      while (next) {
        types.push(next.type)
        next = next.getNextBlock()
      }
      return types
    })
    .sort((a, b) => a[0].localeCompare(b[0]))
}

describe('replaceEmptyHats (OPS-078)', () => {
  it.each([
    ['when_clicked', 'when_start'],
    ['when_bell', 'when_start'],
    ['when_start', 'when_clicked'],
    ['when_bell', 'when_clicked'],
    ['when_start', 'when_bell'],
    ['when_clicked', 'when_bell'],
  ] as const)('replaces a leftover empty %s hat when adding %s', (from, to) => {
    const workspace = makeWorkspace()
    chain(workspace, [from])
    expect(programs(workspace)).toEqual([[from]])
    replaceEmptyHats(workspace, to)
    expect(programs(workspace)).toEqual([])
    chain(workspace, [to])
    expect(programs(workspace)).toEqual([[to]])
    workspace.dispose()
  })

  it('keeps a hat that already has blocks when adding a different hat', () => {
    const workspace = makeWorkspace()
    chain(workspace, ['when_start', 'move_right'])
    replaceEmptyHats(workspace, 'when_clicked')
    expect(programs(workspace)).toEqual([['when_start', 'move_right']])
    workspace.dispose()
  })

  it('keeps every non-empty event script when adding a third hat (multi-event)', () => {
    const workspace = makeWorkspace()
    chain(workspace, ['when_start', 'move_right'])
    chain(workspace, ['when_clicked', 'say_line'])
    replaceEmptyHats(workspace, 'when_bell')
    // duan 2026-12-06 ruling: only the top-level script order is
    // order-insensitive. Normalise the script list by hat type, then compare
    // each script strictly (deepEqual) — internal block order and content
    // are never sorted away or compared as an unordered set.
    const byHat = (scripts: string[][]) =>
      [...scripts].sort((a, b) => a[0].localeCompare(b[0]))
    expect(byHat(programs(workspace))).toEqual([
      ['when_clicked', 'say_line'],
      ['when_start', 'move_right'],
    ])
    workspace.dispose()
  })

  it('drops only the empty hat and keeps the non-empty script', () => {
    const workspace = makeWorkspace()
    chain(workspace, ['when_start'])
    chain(workspace, ['when_clicked', 'move_right'])
    replaceEmptyHats(workspace, 'when_bell')
    expect(programs(workspace)).toEqual([['when_clicked', 'move_right']])
    workspace.dispose()
  })

  it('does not replace a hat of the same type', () => {
    const workspace = makeWorkspace()
    chain(workspace, ['when_start'])
    replaceEmptyHats(workspace, 'when_start')
    expect(programs(workspace)).toEqual([['when_start']])
    workspace.dispose()
  })

  it('ignores non-hat types', () => {
    const workspace = makeWorkspace()
    chain(workspace, ['when_start'])
    replaceEmptyHats(workspace, 'move_right')
    expect(programs(workspace)).toEqual([['when_start']])
    workspace.dispose()
  })

  it('clear keeps the hat, then a different hat replaces it and the rebuild lands under the new hat', () => {
    const workspace = makeWorkspace()
    chain(workspace, ['when_clicked', 'move_right', 'say_line'])
    clearWorkspaceKeepHat(workspace)
    expect(programs(workspace)).toEqual([['when_clicked']])
    replaceEmptyHats(workspace, 'when_start')
    expect(programs(workspace)).toEqual([])
    chain(workspace, ['when_start', 'move_right', 'say_line'])
    expect(programs(workspace)).toEqual([['when_start', 'move_right', 'say_line']])
    workspace.dispose()
  })
})

describe('deleteBlockKeepChain (OPS-078)', () => {
  it('deleting the start hat keeps the rest of the stack (E3 missing-start)', () => {
    const workspace = makeWorkspace()
    const blocks = chain(workspace, ['when_start', 'say_line', 'move_right'])
    deleteBlockKeepChain(blocks[0])
    expect(programs(workspace)).toEqual([['say_line', 'move_right']])
    workspace.dispose()
  })

  it('deleting a middle block heals the stack', () => {
    const workspace = makeWorkspace()
    const blocks = chain(workspace, ['when_start', 'say_line', 'move_right'])
    deleteBlockKeepChain(blocks[1])
    expect(programs(workspace)).toEqual([['when_start', 'move_right']])
    workspace.dispose()
  })
})
