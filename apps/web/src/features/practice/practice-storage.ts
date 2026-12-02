/**
 * 课后练习草稿：按 owner 分键，与课程草稿、课程进度、星星/卡片完全分开。
 * 只保存孩子真实写过的程序、所选目标与真实通过记录；审美和同伴反馈不在这里伪造。
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import type { PortfolioWork } from '@/features/progress/portfolio-works'

import type { PracticeExercise, PracticeKind, UnitPracticeProject } from './practice-model'

export const PRACTICE_DRAFT_PREFIX = 'kids-post-practice-v1'
export const PRACTICE_CHANGED_EVENT = 'kids-practice-changed'
const MAX_BLOCKS = 80
const MAX_BYTES = 64 * 1024

function notifyPracticeChanged() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event(PRACTICE_CHANGED_EVENT))
  }
}

export type PracticeDraft = {
  version: 1
  exerciseId: string
  lessonId: string
  unitId: string
  kind: PracticeKind | 'project'
  title: string
  blocks: ProgramBlock[]
  /** Event practice: one program per character (flat blocks stay empty). */
  scripts?: Record<string, ProgramBlock[]>
  goal?: { x: number; y: number }
  passed: boolean
  savedAt: string
  /** Creative/project only: the child's own title or one-line explanation. */
  workTitle?: string
  /** Scratch practice: the real .sb3 lives in the existing editor store under this key. */
  engine?: 'scratch'
  archiveKey?: string
}

const SCRATCH_ARCHIVE_KEY = /^(?:G[23]-U\d-L\d{2}-(?:basic|advanced|creative|project)|G3-U\d-project)$/

function ownerToken(owner?: string | null): string {
  return owner && owner.length > 0 ? owner : 'guest'
}

export function practiceDraftKey(owner: string | null | undefined, exerciseId: string): string {
  return `${PRACTICE_DRAFT_PREFIX}:${ownerToken(owner)}:${exerciseId.replace(/[^A-Za-z0-9_-]+/g, '_')}`
}

function cleanBlocks(value: unknown): ProgramBlock[] | null {
  if (!Array.isArray(value) || value.length > MAX_BLOCKS) return null
  const out: ProgramBlock[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') return null
    const block = item as Record<string, unknown>
    if (typeof block.type !== 'string' || block.type.length === 0 || block.type.length > 40) return null
    const next: ProgramBlock = { type: block.type }
    if (block.disconnected === true) next.disconnected = true
    if (typeof block.line === 'string' && block.line.length <= 80) next.line = block.line
    if (typeof block.times === 'number' && Number.isInteger(block.times)) next.times = block.times
    if (block.body !== undefined) {
      const body = cleanBlocks(block.body)
      if (!body) return null
      next.body = body
    }
    out.push(next)
  }
  return out
}

function cleanScripts(value: unknown): Record<string, ProgramBlock[]> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const out: Record<string, ProgramBlock[]> = {}
  for (const [actor, blocks] of Object.entries(value)) {
    if (!/^[a-z_]{1,20}$/.test(actor)) return null
    const clean = cleanBlocks(blocks)
    if (!clean) return null
    out[actor] = clean
  }
  return out
}

export function parsePracticeDraft(raw: string | null): PracticeDraft | null {
  if (!raw || raw.length > MAX_BYTES) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const draft = value as Record<string, unknown>
    if (draft.version !== 1) return null
    if (typeof draft.exerciseId !== 'string' || typeof draft.lessonId !== 'string' || typeof draft.unitId !== 'string') return null
    if (!['basic', 'advanced', 'creative', 'project'].includes(String(draft.kind))) return null
    if (typeof draft.title !== 'string' || typeof draft.savedAt !== 'string' || !Number.isFinite(Date.parse(draft.savedAt))) return null
    const blocks = cleanBlocks(draft.blocks)
    if (!blocks) return null
    const scripts = draft.scripts === undefined ? undefined : cleanScripts(draft.scripts)
    if (draft.scripts !== undefined && !scripts) return null
    const goal = draft.goal && typeof draft.goal === 'object'
      ? draft.goal as Record<string, unknown>
      : null
    const cleanGoal = goal && Number.isInteger(goal.x) && Number.isInteger(goal.y)
      ? { x: goal.x as number, y: goal.y as number }
      : undefined
    const scratch = draft.engine === 'scratch'
    if (draft.engine !== undefined && !scratch) return null
    const archiveKey = typeof draft.archiveKey === 'string' ? draft.archiveKey : undefined
    if (scratch && (!archiveKey || !SCRATCH_ARCHIVE_KEY.test(archiveKey))) return null
    if (!scratch && archiveKey !== undefined) return null
    return {
      version: 1,
      exerciseId: draft.exerciseId,
      lessonId: draft.lessonId,
      unitId: draft.unitId,
      kind: draft.kind as PracticeDraft['kind'],
      title: draft.title.slice(0, 120),
      blocks,
      ...(scripts ? { scripts } : {}),
      ...(cleanGoal ? { goal: cleanGoal } : {}),
      passed: draft.passed === true,
      savedAt: draft.savedAt,
      ...(typeof draft.workTitle === 'string' ? { workTitle: draft.workTitle.slice(0, 80) } : {}),
      ...(scratch ? { engine: 'scratch' as const, archiveKey: archiveKey! } : {}),
    }
  } catch {
    return null
  }
}

export function readPracticeDraft(
  storage: Pick<Storage, 'getItem'>,
  owner: string | null | undefined,
  exerciseId: string,
): PracticeDraft | null {
  try {
    return parsePracticeDraft(storage.getItem(practiceDraftKey(owner, exerciseId)))
  } catch {
    return null
  }
}

export function savePracticeDraft(
  storage: Storage,
  owner: string | null | undefined,
  draft: Omit<PracticeDraft, 'version' | 'savedAt'> & { savedAt?: string },
): PracticeDraft {
  const value: PracticeDraft = {
    ...draft,
    version: 1,
    savedAt: draft.savedAt ?? new Date().toISOString(),
  }
  storage.setItem(practiceDraftKey(owner, draft.exerciseId), JSON.stringify(value))
  notifyPracticeChanged()
  return value
}

export function removePracticeDraft(storage: Storage, owner: string | null | undefined, exerciseId: string) {
  storage.removeItem(practiceDraftKey(owner, exerciseId))
  notifyPracticeChanged()
}

export function practiceDraftForExercise(
  storage: Storage,
  owner: string | null | undefined,
  exercise: PracticeExercise,
): PracticeDraft | null {
  return readPracticeDraft(storage, owner, exercise.id)
}

export function draftFromProject(project: UnitPracticeProject, passed: boolean, workTitle?: string): Omit<PracticeDraft, 'version' | 'savedAt'> {
  return {
    exerciseId: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    kind: 'project',
    title: project.title,
    blocks: project.starterBlocks,
    passed,
    ...(workTitle ? { workTitle } : {}),
  }
}

function ownerPrefix(owner: string | null | undefined) {
  return `${PRACTICE_DRAFT_PREFIX}:${ownerToken(owner)}:`
}

/** All practice works for one owner, as ordinary portfolio cards. */
export function collectPracticeWorks(storage: Pick<Storage, 'getItem' | 'length' | 'key'>, owner: string | null | undefined): PortfolioWork[] {
  const prefix = ownerPrefix(owner)
  const works: PortfolioWork[] = []
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (!key?.startsWith(prefix)) continue
      const draft = parsePracticeDraft(storage.getItem(key))
      if (!draft) continue
      const isScratch = draft.engine === 'scratch'
      const hasProgram = draft.blocks.length > 0 || Object.values(draft.scripts ?? {}).some((blocks) => blocks.length > 0)
      if (!hasProgram && !isScratch) continue
      const kindLabel = { basic: '基础', advanced: '进阶', creative: '创作' }[draft.kind as 'basic' | 'advanced' | 'creative'] ?? '练习'
      works.push({
        id: `practice:${draft.exerciseId}`,
        kind: isScratch ? 'scratch' : 'blockly',
        lessonId: draft.lessonId,
        title: draft.workTitle || draft.title,
        meta: draft.kind === 'project' ? `单元项目 · ${draft.title}` : `${isScratch ? 'Scratch 课后练习' : '课后练习'} · ${kindLabel}`,
        updatedAt: draft.savedAt,
        source: 'local',
        href: draft.kind === 'project' ? `/learn/practice/unit/${draft.unitId}` : `/learn/practice/${draft.lessonId}?exercise=${encodeURIComponent(draft.exerciseId)}`,
        cover: { type: 'scene', scene: 'forest', characters: ['fox'] },
        localPassed: draft.passed,
      })
    }
  } catch {
    return works
  }
  return works.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}
