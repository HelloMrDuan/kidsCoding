'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as Blockly from 'blockly'
import { KeyboardNavigation } from '@blockly/keyboard-navigation'

import { BLOCKLY_MEDIA_PATH } from './blockly-media'
import { VERB_LABELLED_BLOCKS, type MotionVerb } from './block-labels'
import { buildSnapshot, LINE_FIELD, REPEAT_BODY_INPUT, REPEAT_TIMES_FIELD, STORY_LINE_BLOCKS } from './blockly-snapshot'
import { BLOCK_LABEL_FIELD, buildKidsToolboxCategories, getKidsBlockLabel, getKidsBlockTheme, getScratchBlockTheme, registerKidsBlocks, SCRATCH_CATEGORY_COLOURS } from './register-kids-blocks'
import { DEFAULT_IF_CONDITION, DEFAULT_REPEAT_TIMES, IF_BLOCK, IF_CONDITION_FIELD, IF_ELSE_INPUT, IF_THEN_INPUT, REPEAT_BLOCK, REPEAT_TIMES_OPTIONS, STORY_IF_BLOCK, STORY_PARALLEL_BLOCK, type ProgramBlock } from './program-tree'
import { restoreBlockSequence } from './restore-block-sequence'
import type { SayLinePreset } from './say-line-presets'

/** SYS-107: snapshots are program trees; a repeat block carries `times` and `body`. */
type BlockSnapshot = ProgramBlock

const BASE_SCALE = 0.9
/** Lowest scale the fit may shrink to: still readable for kids on a 375px phone. */
const MIN_FIT_SCALE = 0.6
const FIT_MARGIN = 12
/** Blockly's scrollbars sit inside the view; keep blocks clear of them. */
const SCROLLBAR_ALLOWANCE = 16

let keyboardNavigationRegistered = false

/** OPS-078: event hat blocks kept by “清空积木重拼”. */
const HAT_BLOCK_TYPES = new Set(['when_start', 'when_clicked', 'when_bell'])

/**
 * OPS-078: “清空积木重拼” keeps the event hat blocks and drops everything
 * else, so the child rebuilds under the same hat instead of starting from
 * an empty canvas. Each hat chain is cleared from the tail backwards
 * (dispose(false) also drops a block's nested children, e.g. a repeat
 * body), so no leftover block depends on dispose cascading down the stack.
 * Exported so the keep-hat rule is unit-testable with a headless workspace.
 */
export function clearWorkspaceKeepHat(workspace: Blockly.Workspace) {
  for (const top of workspace.getTopBlocks(false)) {
    if (HAT_BLOCK_TYPES.has(top.type)) {
      const chain: Blockly.Block[] = []
      let next = top.getNextBlock()
      while (next) {
        chain.push(next)
        next = next.getNextBlock()
      }
      for (let i = chain.length - 1; i >= 0; i--) chain[i].dispose(false)
    } else {
      top.dispose(false)
    }
  }
}

/**
 * OPS-078: adding a different event hat replaces leftover empty hats.
 * After “清空积木重拼” the workspace keeps one empty hat per used type;
 * tapping a different hat must not leave the new blocks anchored under the
 * stale empty hat (positionOrConnectBlock anchors to the first top block),
 * or the child rebuilds under the wrong event. A hat is empty when it has
 * no next block — a hat carries no inputs, so its next-chain is its whole
 * program. Only empty hats of a different type are replaced; any hat with
 * actual blocks attached is kept, so legitimate multi-event programs are
 * never touched. A hat of the same type is never replaced (addBlock no-ops
 * on it before this runs).
 * Exported so the rule is unit-testable with a headless workspace.
 */
export function replaceEmptyHats(workspace: Blockly.Workspace, type: string): void {
  if (!HAT_BLOCK_TYPES.has(type)) return
  for (const top of workspace.getTopBlocks(false)) {
    if (top.type !== type && HAT_BLOCK_TYPES.has(top.type) && !top.getNextBlock()) {
      top.dispose(false)
    }
  }
}
/**
 * OPS-078: delete one block and keep the rest of its stack. `dispose(true)`
 * is documented to heal the gap, but on a top block (no previous
 * connection) Blockly 12.5.1 drops the following chain with the block —
 * E3 missing-start ended with an empty draft after deleting the start hat,
 * although the hat was correctly selected and the delete button was hit.
 * Detach the next block first when the target has no connected previous,
 * so only the selected block is removed and the rest stays as its own stack.
 * Exported so the rule is unit-testable with a headless workspace.
 */
export function deleteBlockKeepChain(block: Blockly.Block): void {
  const next = block.nextConnection
  if (!block.previousConnection?.isConnected() && next?.isConnected()) {
    next.disconnect()
  }
  block.dispose(true)
}


/**
 * UX-203: the keyboard-navigation plugin's styles and its deferring toolbox
 * must be registered once per page load, before Blockly.inject.
 * NOTE: @blockly/keyboard-navigation@3.0.5's own
 * KeyboardNavigation.registerNavigationDeferringToolbox() infinitely
 * recurses (it calls itself instead of the standalone registrar), so the
 * same one-class registration is done here directly with Blockly's public
 * registry API. The class body is identical to the plugin's
 * NavigationDeferringToolbox: a Toolbox whose keydown handling is a no-op
 * so the plugin owns keyboard navigation.
 */
class NavigationDeferringToolbox extends Blockly.Toolbox {
  protected override onKeyDown_(_e: KeyboardEvent) {
    // No-op, prevent keyboard handling by superclass in order to defer to
    // global keyboard navigation.
  }
}

function ensureKeyboardNavigationRegistered() {
  if (keyboardNavigationRegistered) return
  KeyboardNavigation.registerKeyboardNavigationStyles()
  KeyboardNavigation.registerFlyoutCursor()
  Blockly.registry.register(
    Blockly.registry.Type.TOOLBOX,
    Blockly.registry.DEFAULT,
    NavigationDeferringToolbox,
    true,
  )
  keyboardNavigationRegistered = true
}

/**
 * UX-203: category toolbox for the allowed blocks (verb labels preserved).
 * Falls back to an empty flyout when a lesson allows no blocks at all, so a
 * category toolbox is never injected with zero categories.
 */
function buildKidsToolbox(allowedBlocks: string[], motionVerb: MotionVerb) {
  const categories = buildKidsToolboxCategories(allowedBlocks)
  if (categories.length === 0) return { kind: 'flyoutToolbox' as const, contents: [] }
  return {
    kind: 'categoryToolbox' as const,
    contents: categories.map((category) => ({
      kind: 'category' as const,
      name: category.name,
      colour: category.colour,
      contents: flyoutBlocks(category.types, motionVerb),
    })),
  }
}

function flyoutBlocks(types: string[], verb: MotionVerb): Blockly.utils.toolbox.FlyoutItemInfoArray {
  return types.map((type) => VERB_LABELLED_BLOCKS.includes(type)
    ? { kind: 'block', type, fields: { [BLOCK_LABEL_FIELD]: getKidsBlockLabel(type, verb) } }
    : { kind: 'block', type })
}

const DOCKED_FLYOUT = 'kidscoding-docked-flyout'

/** A simple toolbox reserves flyout space in Blockly's own viewport metrics. */
class DockedFlyout extends Blockly.VerticalFlyout {
  reservedWidth = 0

  override getWidth() {
    return Math.max(this.reservedWidth, super.getWidth())
  }

  override getFlyoutScale() {
    // Keep material readable and in the same column while zooming the script.
    return 0.9
  }
}

/**
 * BLK-竖条 root cause: Blockly 12 constructs every flyout's own scrollbar
 * pair with `containerVisible = isHandleVisible = true`, then `Flyout.init()`
 * calls `hide()` — which no-ops because the flyout is not visible yet. Until
 * the flyout is first opened nothing calls `updateDisplay()`, so a flyout
 * that never opens (the auto-closed toolbox flyout, the trashcan flyout)
 * keeps its 25px vertical scrollbar rendered at the injection origin. That
 * orphan bar is the "竖条" beside the first script block.
 *
 * `Flyout.updateDisplay()` recomputes the flyout group AND its scrollbar's
 * container visibility from Blockly's own state (public at runtime, typed
 * `private` in the declarations). Calling it for every flyout of the
 * workspace after inject and after each resize hides the orphan bars by
 * state, not by CSS masking; a flyout that is actually opened still shows
 * its bar through `setVisible()` / `positionAt_()`, and the bar hides again
 * when its contents fit.
 */
function syncFlyoutScrollbars(workspace: Blockly.WorkspaceSvg) {
  const flyouts: { updateDisplay?: () => void }[] = []
  const main = workspace.getFlyout()
  if (main) flyouts.push(main as unknown as { updateDisplay?: () => void })
  const trash = workspace.trashcan?.flyout
  if (trash) flyouts.push(trash as unknown as { updateDisplay?: () => void })
  for (const flyout of flyouts) flyout.updateDisplay?.()
}

/** Parts of the canvas that own their own pointer/wheel handling. */
const DOCKED_NATIVE_TARGETS = [
  '.blocklyFlyout',
  '.blocklyToolboxDiv',
  '.blocklyScrollbar',
  '.blocklyZoom',
  '.blocklyTrash',
  '.blocklyWidgetDiv',
  '.blocklyDropDownDiv',
  '.blocklyBubbleCanvas',
].join(', ')

/**
 * V3 docked canvas without overlay scrollbars.
 *
 * Blockly only enables `move.wheel` / `move.drag` when
 * `options.move.scrollbars` is truthy (Options.parseMoveOptions), so
 * `scrollbars: false` reaches the intended no-bar look but silently disables
 * BOTH ways of moving a long script. Fit shrinks to 0.6 at best, so a 20-block
 * stack cannot be reached at all. Restore exactly the two missing gestures on
 * the workspace SVG, without re-enabling Blockly's scrollbar:
 * - wheel over the script pans it (deltaMode-aware);
 * - dragging the grey background pans it.
 * The flyout / toolbox / zoom / trash keep their own handlers, so material
 * scrolling never moves the script and vice versa.
 */
function enableDockedCanvasPan(workspace: Blockly.WorkspaceSvg) {
  const svg = workspace.getParentSvg()
  const isFreeTarget = (target: EventTarget | null, includeBlocks: boolean) => {
    if (!(target instanceof Element)) return false
    const selector = includeBlocks ? DOCKED_NATIVE_TARGETS : `${DOCKED_NATIVE_TARGETS}, .blocklyBlockCanvas`
    return !target.closest(selector)
  }

  const onWheel = (event: WheelEvent) => {
    // Ctrl/Cmd + wheel stays the browser's page zoom.
    if (event.ctrlKey || event.metaKey) return
    if (!isFreeTarget(event.target, true)) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1
    workspace.scroll(
      workspace.scrollX - event.deltaX * unit,
      workspace.scrollY - event.deltaY * unit,
    )
  }

  let pointerId: number | null = null
  let lastX = 0
  let lastY = 0
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || pointerId !== null) return
    if (!isFreeTarget(event.target, false)) return
    pointerId = event.pointerId
    lastX = event.clientX
    lastY = event.clientY
    svg.setPointerCapture?.(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return
    const dx = event.clientX - lastX
    const dy = event.clientY - lastY
    if (!dx && !dy) return
    lastX = event.clientX
    lastY = event.clientY
    event.preventDefault()
    workspace.scroll(workspace.scrollX - dx, workspace.scrollY - dy)
  }
  const endPan = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return
    pointerId = null
    if (svg.hasPointerCapture?.(event.pointerId)) svg.releasePointerCapture(event.pointerId)
  }

  svg.addEventListener('wheel', onWheel, { passive: false })
  // Blockly stops pointerdown propagation before it reaches the SVG's bubble
  // phase, so the background drag must listen in the capture phase.
  svg.addEventListener('pointerdown', onPointerDown, true)
  svg.addEventListener('pointermove', onPointerMove, { passive: false, capture: true })
  svg.addEventListener('pointerup', endPan, true)
  svg.addEventListener('pointercancel', endPan, true)
  return () => {
    svg.removeEventListener('wheel', onWheel)
    svg.removeEventListener('pointerdown', onPointerDown, true)
    svg.removeEventListener('pointermove', onPointerMove, true)
    svg.removeEventListener('pointerup', endPan, true)
    svg.removeEventListener('pointercancel', endPan, true)
  }
}

export type DockedBlocklyOptions = {
  /** A changed key selects a fresh default category without remounting the engine. */
  stepKey: string
  preferredBlock?: string
}

/**
 * The "point to add / delete / keyboard" tools panel. Docked V3 lessons keep it
 * collapsed under a plain summary; Golden lessons can expand it from a labelled
 * summary; legacy lessons keep the always-visible header row.
 */
function BlocklyToolsPanel({ mode, children }: { mode: 'docked' | 'golden' | 'legacy'; children: ReactNode }) {
  if (mode === 'docked') {
    return (
      <details className="kc-v3-assist">
        <summary data-testid="golden-block-tools">点按添加 · 删除 · 键盘</summary>
        <div className="kc-v3-assist-content">{children}</div>
      </details>
    )
  }
  if (mode === 'golden') {
    return (
      <details className="rounded-[8px] border border-[#e8eef8] bg-[#f3f6fc] p-3">
        <summary className="cursor-pointer text-sm font-bold" data-testid="golden-block-tools">辅助工具 · 点按添加或编辑积木</summary>
        {children}
      </details>
    )
  }
  return (
    <div className="rounded-[8px] border border-[#e8eef8] bg-[#f3f6fc] p-3">
      <div className="flex items-center justify-between gap-3">
        <b className="text-[12px]">本节可用积木</b>
        <span className="kc-text-muted text-[11px]">不会拖也可以点按钮</span>
      </div>
      {children}
    </div>
  )
}

/**
 * TQ-008: on narrow canvases (375/768) the flyout leaves little room, so a stack with the
 * say-line dropdown ran past the right edge. When the program does not fully show, shrink
 * (never below MIN_FIT_SCALE, never above BASE_SCALE) and scroll it back to the top-left so
 * the whole block, dropdown text included, stays visible. A program that already fits is
 * left exactly where it is.
 *
 * TQ-011: when the program itself is set (a step loads its program — prebuilt or carried
 * over — or a button adds/removes a block, e.g. after “清空积木重拼”), `fromTop` always
 * scrolls the stack back to the top-left with a small margin, so the first block
 * (“开始时”/“被点击时”) is never cut off at the top edge. Dragging keeps the child's view.
 */
/** Returns false only when the fit must wait (mid-drag or hidden pane). */
function fitBlocksToView(workspace: Blockly.WorkspaceSvg, fromTop = false, docked = false): boolean {
  if (workspace.isDragging()) return false
  if (workspace.getTopBlocks(false).length === 0) return true
  const box = workspace.getBlocksBoundingBox()
  const contentWidth = box.right - box.left
  const contentHeight = box.bottom - box.top
  if (contentWidth <= 0 || contentHeight <= 0) return true
  const metrics = workspace.getMetricsManager()
  const pixelView = metrics.getViewMetrics(false)
  // Hidden pane (phone tabs): nothing to fit yet; try again when it is shown.
  if (pixelView.width <= 0 || pixelView.height <= 0) return false
  const view = metrics.getViewMetrics(true)
  const allowance = SCROLLBAR_ALLOWANCE / workspace.scale
  const fullyVisible =
    box.left >= view.left &&
    box.top >= view.top &&
    box.right <= view.left + view.width - allowance &&
    box.bottom <= view.top + view.height - allowance
  // The flyout zooms with the workspace, so the view narrows as the scale grows: solve the
  // width fit with the flyout's width at the target scale, not at the current one.
  const flyoutWidth = workspace.getFlyout()?.getWidth() ?? 0
  const fitScale = Math.min(
    BASE_SCALE,
    docked
      ? (pixelView.width - FIT_MARGIN * 2 - SCROLLBAR_ALLOWANCE) / contentWidth
      : (pixelView.width + flyoutWidth - FIT_MARGIN * 2 - SCROLLBAR_ALLOWANCE) /
        (contentWidth + flyoutWidth / workspace.scale),
    (pixelView.height - FIT_MARGIN * 2 - SCROLLBAR_ALLOWANCE) / contentHeight,
  )
  const targetScale = Math.max(MIN_FIT_SCALE, fitScale)
  const canGrowBack = workspace.scale < BASE_SCALE - 0.01 && targetScale > workspace.scale + 0.01
  if (fullyVisible && !canGrowBack && !fromTop) return true
  if (Math.abs(workspace.scale - targetScale) > 0.01) workspace.setScale(targetScale)
  const scale = workspace.scale
  // Still too wide (clamped at MIN_FIT_SCALE, or the flyout grew with the new scale, which
  // narrows the view): trim the left margin (not below 0) so the right edge stays clear of
  // the scrollbar; the top keeps its margin. Re-read the view, since setScale changes it.
  const viewWidth = metrics.getViewMetrics(false).width
  const leftMargin = Math.min(
    FIT_MARGIN,
    Math.max(0, viewWidth - SCROLLBAR_ALLOWANCE - contentWidth * scale),
  )
  workspace.scroll(leftMargin - box.left * scale, FIT_MARGIN - box.top * scale)
  return true
}

/** TQ-009: show this lesson's wording (“走” or “飞”) on a move/repeat block. */
function applyMotionLabel(block: Blockly.Block, verb: MotionVerb) {
  if (!VERB_LABELLED_BLOCKS.includes(block.type)) return
  const label = getKidsBlockLabel(block.type, verb)
  const field = block.getField(BLOCK_LABEL_FIELD)
  if (field && field.getValue() !== label) field.setValue(label)
}

/** SYS-107: build a restored block (and, for repeat/branches, everything inside it). */
function createRestoredBlock(
  workspace: Blockly.WorkspaceSvg,
  snapshot: BlockSnapshot,
  decorate: (block: Blockly.BlockSvg, snapshot: BlockSnapshot) => void,
): Blockly.BlockSvg {
  const block = workspace.newBlock(snapshot.type)
  if (snapshot.type === REPEAT_BLOCK) {
    block.setFieldValue(String(snapshot.times ?? DEFAULT_REPEAT_TIMES), REPEAT_TIMES_FIELD)
  }
  // RELEASE-105 G1: restore dropdown/number choices (scene, coordinate, speed...).
  if (snapshot.fields) {
    for (const [name, value] of Object.entries(snapshot.fields)) {
      try {
        block.setFieldValue(String(value), name)
      } catch {
        // A field removed by a later block revision is ignored; the block stays.
      }
    }
  }
  if (snapshot.type === IF_BLOCK) {
    block.setFieldValue(String(snapshot.condition ?? DEFAULT_IF_CONDITION), IF_CONDITION_FIELD)
  }
  decorate(block, snapshot)
  block.initSvg()
  block.render()
  const connectSequence = (children: BlockSnapshot[] | undefined, inputName: string) => {
    if (!children?.length) return
    let previous: Blockly.BlockSvg | null = null
    for (const child of children) {
      const childBlock = createRestoredBlock(workspace, child, decorate)
      const target = previous ? previous.nextConnection : block.getInput(inputName)?.connection
      if (target && childBlock.previousConnection) target.connect(childBlock.previousConnection)
      previous = childBlock
    }
  }
  if (snapshot.type === REPEAT_BLOCK) connectSequence(snapshot.body, REPEAT_BODY_INPUT)
  if (snapshot.type === IF_BLOCK) {
    connectSequence(snapshot.then, IF_THEN_INPUT)
    connectSequence(snapshot.else, IF_ELSE_INPUT)
  }
  if (snapshot.type === STORY_IF_BLOCK) {
    connectSequence(snapshot.body, 'DO')
    connectSequence(snapshot.elseBody, 'ELSE')
  }
  if (snapshot.type === STORY_PARALLEL_BLOCK) {
    connectSequence(snapshot.body, 'DO_A')
    connectSequence(snapshot.bodyB, 'DO_B')
  }
  return block
}

/**
 * TQ-008: in a lesson with preset dialogue, every say block on the workspace carries a
 * dropdown of the preset lines (no free text). Appending a field fires no Blockly event.
 */
function ensureLineField(block: Blockly.Block, choices: readonly SayLinePreset[], lineId: string) {
  if (!STORY_LINE_BLOCKS.has(block.type) || block.getField(LINE_FIELD)) return
  const dropdown = new Blockly.FieldDropdown(choices.map((choice) => [choice.text, choice.id] as [string, string]))
  dropdown.setValue(choices.some((choice) => choice.id === lineId) ? lineId : choices[0].id)
  // Own row under “说一句话”, so the block stays narrow enough for the phone workspace.
  block.appendDummyInput('LINE_ROW').appendField(dropdown, LINE_FIELD)
  block.setInputsInline(false)
}

/** SYS-107: the last block of the main stack (the first top block), or null. */
function mainTail(workspace: Blockly.WorkspaceSvg, exceptId?: string): Blockly.Block | null {
  const anchor = workspace.getTopBlocks(true).filter((item) => item.id !== exceptId)[0]
  if (!anchor) return null
  let tail: Blockly.Block = anchor
  while (tail.getNextBlock()) tail = tail.getNextBlock() as Blockly.Block
  return tail
}

/** SYS-107: put a tapped-in block at the end of a repeat's mouth. */
function connectIntoRepeat(repeat: Blockly.Block, block: Blockly.BlockSvg) {
  const input = repeat.getInput(REPEAT_BODY_INPUT)?.connection
  if (!input || !block.previousConnection) return false
  let last = repeat.getInputTargetBlock(REPEAT_BODY_INPUT)
  try {
    if (!last) {
      input.connect(block.previousConnection)
      return true
    }
    while (last.getNextBlock()) last = last.getNextBlock() as Blockly.Block
    last.nextConnection?.connect(block.previousConnection)
    return true
  } catch {
    return false
  }
}

function positionOrConnectBlock(
  workspace: Blockly.WorkspaceSvg,
  block: Blockly.BlockSvg,
) {
  const existingTopBlocks = workspace
    .getTopBlocks(true)
    .filter((item) => item.id !== block.id)
  const anchor = existingTopBlocks[0]

  if (!anchor || !block.previousConnection) {
    block.moveBy(28, 28 + existingTopBlocks.length * 72)
    return
  }

  let tail: Blockly.Block = anchor
  while (tail.getNextBlock()) {
    tail = tail.getNextBlock() as Blockly.Block
  }

  try {
    tail.nextConnection?.connect(block.previousConnection)
  } catch {
    block.moveBy(28, 28 + existingTopBlocks.length * 72)
  }
}

export function BlocklyWorkspace({
  allowedBlocks,
  blocks,
  onSnapshotChange,
  enableProgramTools = false,
  snapStartOnTop = false,
  sayLineChoices,
  motionVerb = 'walk',
  docked,
  layoutMode = 'legacy',
  highlightIndex,
  reportMountNormalization = true,
}: {
  allowedBlocks: string[]
  blocks: BlockSnapshot[]
  onSnapshotChange: (blocks: BlockSnapshot[]) => void
  enableProgramTools?: boolean
  /** Grid lessons: a start hat added by button snaps onto a headless stack. */
  snapStartOnTop?: boolean
  /** TQ-008: preset lines the say block may speak in this lesson (dropdown + buttons). */
  sayLineChoices?: readonly SayLinePreset[]
  /** TQ-009: the butterfly flies, so its move/repeat blocks say “飞”. */
  motionVerb?: MotionVerb
  docked?: DockedBlocklyOptions
  layoutMode?: 'legacy' | 'golden'
  /** Position in the connected program, with the event hat at index zero. */
  highlightIndex?: number
  /**
   * Report the canvas once on mount even when nobody edited it (default, all
   * existing callers). OPS-053's event studio turns this off: its starter
   * programs keep a start hat below other blocks on purpose, Blockly rebuilds
   * that as a separate stack, and reporting it would count as an edit.
   */
  reportMountNormalization?: boolean
}) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const flyoutColumnRef = useRef<HTMLDivElement | null>(null)
  const workspaceRef = useRef<Blockly.WorkspaceSvg | null>(null)
  const showFromTopRef = useRef<(() => void) | null>(null)
  const lastSelectedBlockIdRef = useRef<string | null>(null)
  const latestBlocksRef = useRef(blocks)
  // Fixed for the component's lifetime (callers re-key to remount) and read
  // only inside the injection effect, so it never triggers a re-injection.
  const reportMountNormalizationRef = useRef(reportMountNormalization)
  const choicesKey = sayLineChoices?.map((choice) => `${choice.id}:${choice.text}`).join('|') ?? ''
  const choicesRef = useRef(sayLineChoices)
  const lastChosenLineRef = useRef<string | undefined>(sayLineChoices?.[0]?.id)
  const [pickedLine, setPickedLine] = useState<string | undefined>(undefined)
  /** SYS-107: where tapped-in blocks go while the program ends with a repeat. */
  const [repeatTarget, setRepeatTarget] = useState<'inside' | 'after'>('inside')
  const connectedTop = blocks.filter((block) => !block.disconnected)
  const tailRepeat = connectedTop[connectedTop.length - 1]?.type === REPEAT_BLOCK ? connectedTop[connectedTop.length - 1] : null
  /**
   * OPS-078: the bar shows the default for blocks added next, not the line
   * of the first say block on the canvas. Deriving it from the first block
   * (the old `sayBlockLine ?? pickedLine`) meant the bar could never express
   * a default different from what was already placed — and the effect below
   * then overwrote the child's pick with that block's line.
   */
  const chosenLine = pickedLine ?? sayLineChoices?.[0]?.id
  const allowedBlockKey = useMemo(() => allowedBlocks.join('|'), [allowedBlocks])
  const stableAllowedBlocks = useMemo(
    () => (allowedBlockKey ? allowedBlockKey.split('|') : []),
    [allowedBlockKey],
  )
  const isDocked = docked !== undefined
  const categories = useMemo(() => buildKidsToolboxCategories(stableAllowedBlocks, SCRATCH_CATEGORY_COLOURS), [stableAllowedBlocks])
  const defaultCategory = categories.find((category) => category.types.includes(docked?.preferredBlock ?? '')) ?? categories[0]
  const [selection, setSelection] = useState<{ step: string; name: string }>()
  const selectedCategory = (selection && selection.step === docked?.stepKey
    ? categories.find((category) => category.name === selection.name)
    : undefined) ?? defaultCategory
  // A docked workspace updates its own flyout below, rather than re-injecting
  // when a new teaching step unlocks a block.
  const injectionBlocks = isDocked ? null : stableAllowedBlocks
  // Legacy lessons advance by replacing the callback and restoring the next
  // step's initial program, even when the block allowlist hasn't changed.
  const injectionSnapshotHandler = isDocked ? null : onSnapshotChange
  const setupRef = useRef({ stableAllowedBlocks, onSnapshotChange })
  useEffect(() => {
    setupRef.current = { stableAllowedBlocks, onSnapshotChange }
  }, [stableAllowedBlocks, onSnapshotChange])

  useEffect(() => {
    latestBlocksRef.current = blocks
    choicesRef.current = sayLineChoices
    if (chosenLine) lastChosenLineRef.current = chosenLine
  }, [blocks, sayLineChoices, chosenLine])

  function snapshotOf(workspace: Blockly.WorkspaceSvg) {
    const choices = choicesRef.current
    if (choices && choices.length > 0) {
      workspace.getAllBlocks(false).forEach((block) => ensureLineField(block, choices, lastChosenLineRef.current ?? choices[0].id))
    }
    return buildSnapshot(workspace)
  }

  useEffect(() => {
    registerKidsBlocks()
    ensureKeyboardNavigationRegistered()
    if (isDocked && !Blockly.registry.hasItem(Blockly.registry.Type.FLYOUTS_VERTICAL_TOOLBOX, DOCKED_FLYOUT)) {
      Blockly.registry.register(Blockly.registry.Type.FLYOUTS_VERTICAL_TOOLBOX, DOCKED_FLYOUT, DockedFlyout)
    }

    if (!mountRef.current) {
      return
    }

    const workspace = Blockly.inject(mountRef.current, {
      media: BLOCKLY_MEDIA_PATH,
      renderer: 'zelos',
      theme: isDocked ? getScratchBlockTheme() : getKidsBlockTheme(),
      grid: { spacing: 18, length: 2, colour: '#dbe4f1', snap: false },
      toolbox: injectionBlocks
        ? buildKidsToolbox(injectionBlocks, motionVerb)
        : { kind: 'flyoutToolbox', contents: [] },
      plugins: isDocked ? { flyoutsVerticalToolbox: DOCKED_FLYOUT } : undefined,
      trashcan: true,
      move: {
        // V3 docked canvas: Blockly's main-workspace scrollbars paint a ~20px
        // vertical handle over the right edge of the script area. At 375px it
        // covered the say-line block (measured 18.8×88.8 overlap), so the
        // classroom uses the prototype's canvas instead: pan by dragging the
        // background / wheel, no overlay bar on top of the blocks. Flyout
        // scrollbars are separate and stay enabled.
        scrollbars: !isDocked,
        drag: true,
        wheel: true,
      },
      zoom: {
        controls: true,
        // Wheel over the docked canvas pans the long script (move.wheel). If
        // Blockly also owns wheel-zoom, it pans nothing and zooms instead, so a
        // 20-block script can only be reached by dragging the background.
        // Docked zoom stays on the explicit ± controls and 适合画面.
        wheel: !isDocked,
        startScale: BASE_SCALE,
        minScale: MIN_FIT_SCALE,
        maxScale: 1.2,
      },
    })

    workspaceRef.current = workspace
    const disposeDockedPan = isDocked ? enableDockedCanvasPan(workspace) : null
    const keyboardNav = new KeyboardNavigation(workspace)
    const restoredBlocks = restoreBlockSequence(
      latestBlocksRef.current,
      setupRef.current.stableAllowedBlocks,
    )

    restoredBlocks.forEach((snapshot) => {
      const block = createRestoredBlock(workspace, snapshot, (created, item) => {
        applyMotionLabel(created, motionVerb)
        if (choicesRef.current && choicesRef.current.length > 0) {
          ensureLineField(created, choicesRef.current, item.line ?? lastChosenLineRef.current ?? choicesRef.current[0].id)
        }
      })
      if ((snapshot as BlockSnapshot).disconnected) block.moveBy(28, 230)
      else positionOrConnectBlock(workspace, block)
    })

    // Hide orphan flyout scrollbars before the first paint (see helper).
    syncFlyoutScrollbars(workspace)

    let fitFrame = 0
    // The program loaded with the step is shown from the top until the child moves it.
    let pendingFromTop = true
    const scheduleFit = (fromTop = false) => {
      if (fromTop) pendingFromTop = true
      cancelAnimationFrame(fitFrame)
      fitFrame = requestAnimationFrame(() => {
        if (fitBlocksToView(workspace, pendingFromTop, isDocked)) pendingFromTop = false
      })
    }
    showFromTopRef.current = () => scheduleFit(true)

    // Legacy lessons restore the next step's program on every change, so they
    // re-fit. The V3 docked canvas is one long, user-panned program: re-fitting
    // on an edit jumped a kid who was editing the bottom of a long script back
    // to the top of the first block.
    const autoFit = !isDocked && layoutMode === 'legacy'

    const handleResize = () => {
      if (layoutMode === 'golden' && (!mountRef.current?.offsetWidth || workspace.isDragging())) return
      const flyout = workspace.getFlyout()
      if (flyout instanceof DockedFlyout && flyoutColumnRef.current) {
        flyout.reservedWidth = flyoutColumnRef.current.offsetWidth
      }
      Blockly.svgResize(workspace)
      syncFlyoutScrollbars(workspace)
      if (autoFit || pendingFromTop) scheduleFit()
    }

    let previousSnapshot = JSON.stringify(latestBlocksRef.current)
    const handleChange = (event?: Blockly.Events.Abstract) => {
      // UX-203: remember the last selected block id so the delete button
      // (whose own mousedown deselects first) can still remove it.
      if (event instanceof Blockly.Events.Selected && event.newElementId) {
        lastSelectedBlockIdRef.current = event.newElementId
      }
      const next = snapshotOf(workspace)
      const key = JSON.stringify(next)
      // Focus, selection and viewport changes do not edit the program.
      if (key !== previousSnapshot) {
        previousSnapshot = key
        const notifySnapshot = injectionSnapshotHandler ?? setupRef.current.onSnapshotChange
        notifySnapshot(next)
        if (autoFit) scheduleFit()
      } else if (event?.type === Blockly.Events.BLOCK_DRAG && !(event as Blockly.Events.BlockDrag).isStart) {
        if (autoFit) scheduleFit()
        else handleResize()
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      handleResize()
    })

    resizeObserver.observe(mountRef.current)
    workspace.addChangeListener(handleChange)
    requestAnimationFrame(() => {
      handleResize()
    })
    window.addEventListener('resize', handleResize)
    if (reportMountNormalizationRef.current) {
      handleChange()
    } else {
      // OPS-053: loading a stored program is not an edit. When Blockly cannot
      // rebuild it verbatim (e.g. a start hat stored below other blocks comes
      // back as a separate stack), remember the canvas form without reporting
      // it; the next real edit reports the whole canvas as usual.
      previousSnapshot = JSON.stringify(snapshotOf(workspace))
    }

    return () => {
      cancelAnimationFrame(fitFrame)
      showFromTopRef.current = null
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleResize)
      workspace.removeChangeListener(handleChange)
      keyboardNav.dispose()
      disposeDockedPan?.()
      workspace.dispose()
      workspaceRef.current = null
      lastSelectedBlockIdRef.current = null
    }
    // choicesKey re-injects when the lesson's preset lines change (snapshotOf only reads refs).
  }, [injectionBlocks, injectionSnapshotHandler, choicesKey, motionVerb, isDocked, layoutMode])

  useEffect(() => {
    if (!isDocked) return
    const workspace = workspaceRef.current
    const flyout = workspace?.getFlyout()
    if (!workspace || !(flyout instanceof DockedFlyout)) return
    flyout.reservedWidth = flyoutColumnRef.current?.offsetWidth ?? 0
    flyout.show(flyoutBlocks(selectedCategory?.types ?? [], motionVerb))
    flyout.scrollToStart()
    Blockly.svgResize(workspace)
    showFromTopRef.current?.()
  }, [isDocked, selectedCategory, motionVerb, choicesKey])

  useEffect(() => {
    if (layoutMode !== 'golden') return
    const workspace = workspaceRef.current
    if (!workspace) return
    let block: Blockly.Block | null = highlightIndex === undefined ? null : workspace.getTopBlocks(true)[0] ?? null
    for (let index = 0; block && index < (highlightIndex ?? 0); index += 1) block = block.getNextBlock()
    workspace.highlightBlock(block?.id ?? null)
  }, [highlightIndex, layoutMode])

  function addBlock(type: string) {
    const workspace = workspaceRef.current

    if (!workspace) {
      return
    }

    const currentBlocks = snapshotOf(workspace)
    if (
      (type === 'when_start' || type === 'when_clicked' || type === 'when_bell') &&
      currentBlocks.some((block) => block.type === type)
    ) {
      onSnapshotChange(currentBlocks)
      return
    }

    // OPS-078: tapping a different hat replaces leftover empty hats
    // (e.g. after “清空积木重拼”); non-empty event scripts are kept.
    replaceEmptyHats(workspace, type)

    const block = workspace.newBlock(type)
    applyMotionLabel(block, motionVerb)
    block.initSvg()
    block.render()
    // A start hat added by button snaps on top of a headless stack (e.g. a
    // starter program missing its start), so tapping alone can fix it.
    const headless = snapStartOnTop && !block.previousConnection && block.nextConnection
      ? workspace.getTopBlocks(true).find((item) => item.id !== block.id && item.previousConnection && !item.previousConnection.isConnected())
      : undefined
    if (headless?.previousConnection && block.nextConnection) {
      const { x, y } = headless.getRelativeToSurfaceXY()
      block.moveTo(new Blockly.utils.Coordinate(x, Math.max(0, y - 48)))
      try {
        block.nextConnection.connect(headless.previousConnection)
      } catch {
        positionOrConnectBlock(workspace, block)
      }
    } else {
      const tail = mainTail(workspace, block.id)
      const intoRepeat = repeatTarget === 'inside' && tail?.type === REPEAT_BLOCK && connectIntoRepeat(tail, block)
      if (!intoRepeat) positionOrConnectBlock(workspace, block)
    }
    // A new repeat opens its mouth: the next tapped blocks go inside it.
    if (type === REPEAT_BLOCK) setRepeatTarget('inside')

    onSnapshotChange(snapshotOf(workspace))
    showFromTopRef.current?.()
  }

  /** SYS-107: tap a number to set how many times the last repeat runs. */
  function setTailRepeatTimes(times: number) {
    const workspace = workspaceRef.current
    if (!workspace) return
    const tail = mainTail(workspace)
    if (tail?.type !== REPEAT_BLOCK) return
    tail.setFieldValue(String(times), REPEAT_TIMES_FIELD)
    onSnapshotChange(snapshotOf(workspace))
  }

  /**
   * OPS-078: the bar picks the default line for blocks added AFTER the tap.
   * It used to rewrite the LINE field of every say block on the canvas, so
   * one tap silently changed lines the child had already placed (U1/U3/U4
   * acceptance). Existing blocks keep their own line; only blocks without a
   * LINE field pick this up, via ensureLineField in snapshotOf / tap-in.
   */
  function chooseLine(lineId: string) {
    lastChosenLineRef.current = lineId
    setPickedLine(lineId)
  }

  function clearProgramKeepHat() {
    const workspace = workspaceRef.current
    if (!workspace) return
    clearWorkspaceKeepHat(workspace)
    onSnapshotChange(snapshotOf(workspace))
  }

  function removeLastBlock() {
    const workspace = workspaceRef.current
    if (!workspace) return
    const tops = workspace.getTopBlocks(true)
    let tail = tops[tops.length - 1]
    if (!tail) return
    while (tail.getNextBlock()) tail = tail.getNextBlock() as Blockly.BlockSvg
    // SYS-107: while filling a repeat, undo takes back the last block inside it.
    let inner = repeatTarget === 'inside' && tail.type === REPEAT_BLOCK ? tail.getInputTargetBlock(REPEAT_BODY_INPUT) : null
    if (inner) {
      while (inner.getNextBlock()) inner = inner.getNextBlock() as Blockly.BlockSvg
      tail = inner as Blockly.BlockSvg
    }
    tail.dispose(false)
    onSnapshotChange(snapshotOf(workspace))
    showFromTopRef.current?.()
  }

  /** UX-203: delete the block the child selected in the workspace (click or keyboard). */
  function deleteSelectedBlock() {
    const workspace = workspaceRef.current
    if (!workspace) return
    // Clicking this button deselects the block first (Blockly clears the
    // selection on outside mousedown), so getSelected() is already null by
    // click time. Fall back to the last block the change listener saw
    // selected; a stale id simply resolves to nothing.
    const selected = Blockly.getSelected()
    let target: Blockly.BlockSvg | null = null
    if (selected instanceof Blockly.BlockSvg && selected.workspace === workspace) target = selected
    if (!target && lastSelectedBlockIdRef.current) {
      const byId = workspace.getBlockById(lastSelectedBlockIdRef.current)
      if (byId instanceof Blockly.BlockSvg) target = byId
    }
    lastSelectedBlockIdRef.current = null
    if (!target) return
    deleteBlockKeepChain(target)
    onSnapshotChange(snapshotOf(workspace))
    showFromTopRef.current?.()
  }

  function resetScriptZoom() {
    const workspace = workspaceRef.current
    if (!workspace) return
    workspace.setScale(workspace.options.zoomOptions.startScale)
    workspace.scrollCenter()
  }

  return (
    <section className={isDocked ? 'kc-v3-blockly' : 'flex flex-col gap-3'} data-testid="lesson-blockly-workspace">
      {isDocked && <>
        <header className="kc-v3-editor-head" data-testid="v3-editor-head">
          <span className="kc-v3-paneltitle">
            <span className="kc-v3-headerglyph" aria-hidden="true">▦</span>
            积木编程
            <span className="kc-v3-secondary">Blockly</span>
          </span>
          <div className="kc-v3-editor-tools">
            <button type="button" data-testid="v3-undo" onClick={() => workspaceRef.current?.undo(false)}>↶ 撤销</button>
            <button type="button" data-testid="v3-redo" onClick={() => workspaceRef.current?.undo(true)}>↷ 重做</button>
            <button type="button" data-testid="v3-fit" onClick={() => showFromTopRef.current?.()}>⤢ 适合画面</button>
            <span className="kc-v3-zoom-label">素材缩放 90%</span>
          </div>
        </header>
        <nav className="kc-v3-categories" data-testid="v3-categories" aria-label="积木分类">
          {categories.map((category) => (
            <button type="button" key={category.name} aria-pressed={selectedCategory?.name === category.name}
              onClick={() => setSelection({ step: docked.stepKey, name: category.name })}>
              <span style={{ background: category.colour }} aria-hidden="true" />
              {category.name}
            </button>
          ))}
        </nav>
        <div className="kc-v3-touch-zoom" role="group" aria-label="脚本缩放">
          <button type="button" aria-label="缩小脚本" onClick={() => workspaceRef.current?.zoomCenter(-1)}>−</button>
          <button type="button" aria-label="重置脚本缩放" onClick={resetScriptZoom}>↺</button>
          <button type="button" aria-label="放大脚本" onClick={() => workspaceRef.current?.zoomCenter(1)}>+</button>
        </div>
        <div className="kc-v3-flyout-size" data-testid="v3-flyout" aria-hidden="true" ref={flyoutColumnRef} />
      </>}
      {/* isolate: Blockly's flyout (z-index 20) must not paint over the sticky top bar when scrolled. */}
      <div className={isDocked ? 'kc-v3-engine' : 'isolate overflow-hidden rounded-[10px] border border-[var(--kc-line)] bg-white'}>
        <div
          ref={mountRef}
          className={isDocked
            ? 'kc-v3-engine-mount'
            : `relative overflow-hidden bg-white ${layoutMode === 'golden' ? 'kc-golden-blockly-mount' : 'h-[420px]'}`}
        />
      </div>
      {/* UX-203: host for the keyboard-navigation "/" help popup (empty until opened). */}
      <div id="shortcuts" className={isDocked ? 'kc-v3-shortcuts' : undefined} />

      <BlocklyToolsPanel mode={isDocked ? 'docked' : layoutMode === 'golden' ? 'golden' : 'legacy'}>
        <div className="mt-2 flex flex-wrap gap-2" data-testid="lesson-block-palette">
          {/* UX-203: delete is core workspace UX like the trashcan, so it is
              not gated with the practice-only 撤回 / 清空 tools. */}
          <button type="button" data-testid="lesson-delete-selected" className="kc-action-surface kc-btn-outline kc-btn-sm" onClick={deleteSelectedBlock}>删除选中积木</button>
          {enableProgramTools && <>
            <button type="button" data-testid="lesson-remove-last" className="kc-action-surface kc-btn-outline kc-btn-sm" onClick={removeLastBlock}>撤回最后一块</button>
            <button type="button" data-testid="lesson-clear-program" className="kc-action-surface kc-btn-outline kc-btn-sm"
              onClick={clearProgramKeepHat}>清空积木重拼</button>
          </>}
          {stableAllowedBlocks.map((type) => (
            <button
              key={type}
              className="kc-block-chip"
              data-block={type}
              data-testid={`lesson-add-${type}`}
              onClick={() => addBlock(type)}
              type="button"
            >
              添加积木：{getKidsBlockLabel(type, motionVerb)}
            </button>
          ))}
        </div>
        {tailRepeat && stableAllowedBlocks.includes(REPEAT_BLOCK) ? (
          <div className="mt-3 flex flex-col gap-2" data-testid="lesson-repeat-tools">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby="lesson-repeat-times-label">
              <b className="text-[12px]" id="lesson-repeat-times-label">🔁 重复几次？</b>
              {REPEAT_TIMES_OPTIONS.map((n) => (
                <button
                  aria-pressed={(tailRepeat.times ?? DEFAULT_REPEAT_TIMES) === n}
                  className={`kc-say-choice kc-repeat-choice ${(tailRepeat.times ?? DEFAULT_REPEAT_TIMES) === n ? 'kc-say-choice-on' : ''}`}
                  data-testid={`lesson-repeat-times-${n}`}
                  key={n}
                  onClick={() => setTailRepeatTimes(n)}
                  type="button"
                >
                  {n} 次
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby="lesson-repeat-target-label">
              <b className="text-[12px]" id="lesson-repeat-target-label">点按钮加的积木放到：</b>
              <button
                aria-pressed={repeatTarget === 'inside'}
                className={`kc-say-choice kc-repeat-choice ${repeatTarget === 'inside' ? 'kc-say-choice-on' : ''}`}
                data-testid="lesson-repeat-target-inside"
                onClick={() => setRepeatTarget('inside')}
                type="button"
              >
                重复里面
              </button>
              <button
                aria-pressed={repeatTarget === 'after'}
                className={`kc-say-choice kc-repeat-choice ${repeatTarget === 'after' ? 'kc-say-choice-on' : ''}`}
                data-testid="lesson-repeat-target-after"
                onClick={() => setRepeatTarget('after')}
                type="button"
              >
                重复后面
              </button>
            </div>
          </div>
        ) : null}
        {sayLineChoices && sayLineChoices.length > 0 && stableAllowedBlocks.includes('say_line') ? (
          <div className="mt-3" data-testid="lesson-say-line-choices">
            <b className="text-[12px]" id="lesson-say-line-choices-label">💬 新“说一句话”的默认对白（只影响新加的积木）</b>
            <div aria-labelledby="lesson-say-line-choices-label" className="mt-2 flex flex-wrap gap-2" role="group">
              {sayLineChoices.map((choice) => (
                <button
                  aria-pressed={chosenLine === choice.id}
                  className={`kc-say-choice ${chosenLine === choice.id ? 'kc-say-choice-on' : ''}`}
                  data-testid={`lesson-say-line-${choice.id}`}
                  key={choice.id}
                  onClick={() => chooseLine(choice.id)}
                  type="button"
                >
                  {choice.text}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </BlocklyToolsPanel>
    </section>
  )
}
