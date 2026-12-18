import { describe, expect, it } from 'vitest'

import { curriculumTracks } from '@/features/curriculum/full-catalog-access'
import { getLessonMaturity } from '@/features/curriculum/lesson-maturity'

import { UNIFIED_DETAIL_LESSON_IDS, getCourseDetailView } from './course-detail-data'

describe('OPS-083 unified course-detail rollout covers all 96 core lessons', () => {
  const coreTracks = curriculumTracks.filter((track) => ['G0', 'G1', 'G2', 'G3'].includes(track.id))
  const coreLessons = coreTracks.flatMap((track) =>
    track.units.flatMap((unit) => unit.lessons.map((lesson) => ({ lesson, unit, track }))),
  )

  it('selects exactly the 96 G0–G3 lessons', () => {
    expect(coreTracks).toHaveLength(4)
    expect(coreLessons).toHaveLength(96)
    expect(UNIFIED_DETAIL_LESSON_IDS.size).toBe(96)
    for (const { lesson } of coreLessons) expect(UNIFIED_DETAIL_LESSON_IDS.has(lesson.id)).toBe(true)
  })

  it('builds a real detail view for every core lesson from catalog and classroom data', () => {
    for (const { lesson, unit, track } of coreLessons) {
      const detail = getCourseDetailView(lesson.id)
      expect(detail, lesson.id).not.toBeNull()
      expect(detail!.id).toBe(lesson.id)
      expect(detail!.title).toBe(lesson.title)
      expect(detail!.trackId).toBe(track.id)
      expect(detail!.unitId).toBe(unit.id)
      expect(detail!.unitNumber).toBeGreaterThanOrEqual(1)
      expect(detail!.lessonNumber).toBeGreaterThanOrEqual(1)
      expect(detail!.unitNumber).toBeLessThanOrEqual(track.units.length)
      expect(detail!.lessonNumber).toBeLessThanOrEqual(unit.lessons.length)
      expect(detail!.status.label.length).toBeGreaterThan(0)
      expect(Array.isArray(detail!.objectives)).toBe(true)
      expect(Array.isArray(detail!.steps)).toBe(true)
      // A published/trial lesson must point at a real classroom route.
      if (detail!.status.tone !== 'gray') expect(detail!.trialRoute).toBeTruthy()
    }
  })

  it('keeps every core lesson on its own track and real catalog unit', () => {
    for (const { lesson } of coreLessons) {
      const detail = getCourseDetailView(lesson.id)!
      expect(detail.trackTitle.length).toBeGreaterThan(0)
      expect(detail.unitTitle.length).toBeGreaterThan(0)
      expect(detail.focusConcept.length).toBeGreaterThan(0)
    }
  })

  it('keeps the previous per-engine entry test id on every playable core lesson', () => {
    // Classroom e2e suites (and other teams' specs) enter a lesson through these
    // ids; the template must not replace them with a template-only id.
    const engineIds = new Set(['scratch-trial-entry', 'event-trial-entry', 'story-trial-entry', 'grid-trial-entry'])
    for (const { lesson } of coreLessons) {
      const detail = getCourseDetailView(lesson.id)!
      if (detail.trialRoute) expect(engineIds.has(detail.entryTestId), `${lesson.id} → ${detail.entryTestId}`).toBe(true)
      else expect(detail.entryTestId).toBe('course-detail-start')
    }
    const pinned: Array<[string, string, string]> = [
      ['G0-U1-L01', 'grid-trial-entry', '/studio/blockly/grid/G0-U1-L01'],
      ['G1-U1-L01', 'story-trial-entry', ''],
      ['G3-U1-L02', 'scratch-trial-entry', '/learn/scratch-lab/G3-U1-L02/golden'],
      ['G2-U3-L04', 'scratch-trial-entry', '/studio/scratch/g2-u3-l04'],
    ]
    for (const [id, testId, route] of pinned) {
      const detail = getCourseDetailView(id)!
      expect(detail.entryTestId, id).toBe(testId)
      if (route) expect(detail.trialRoute, id).toBe(route)
    }
  })

  it('keeps a lesson-specific first-visit CTA wording only where the previous page had one', () => {
    // The previous page used the grid lesson's trialIntroduction.action; only
    // G0-U3-L05 defines one today (grid-lab e2e asserts 「开始画围栏」).
    expect(getCourseDetailView('G0-U3-L05')!.startLabel).toBe('开始画围栏')
    for (const { lesson } of coreLessons) {
      if (lesson.id === 'G0-U3-L05') continue
      expect(getCourseDetailView(lesson.id)!.startLabel, lesson.id).toBeNull()
    }
  })

  it('uses a document navigation exactly where the previous page did (Scratch golden workbenches)', () => {
    // WorkspaceLink lets the workbench's native beforeunload guard unsaved edits on Back.
    for (const { lesson } of coreLessons) {
      const detail = getCourseDetailView(lesson.id)!
      const golden = detail.entryTestId === 'scratch-trial-entry' && !!detail.trialRoute?.endsWith('/golden')
      expect(detail.documentNavigation, lesson.id).toBe(golden)
    }
    expect(getCourseDetailView('G2-U1-L03')!.documentNavigation).toBe(true)
    expect(getCourseDetailView('G2-U3-L04')!.documentNavigation).toBe(false)
    expect(getCourseDetailView('G0-U1-L01')!.documentNavigation).toBe(false)
  })

  it('syncs every core lesson entry route with the main maturity registry', () => {
    // OPS-083 item 5: the detail CTA must open exactly the route the main
    // registry (lesson-maturity.ts) registers — never a locally re-derived
    // route that can drift from the formal classroom entry.
    for (const { lesson } of coreLessons) {
      const detail = getCourseDetailView(lesson.id)!
      const maturity = getLessonMaturity(lesson.id)
      expect(detail.trialRoute, lesson.id).toBe(maturity?.trialRoute ?? null)
      expect(detail.maturityLevel, lesson.id).toBe(maturity?.level ?? 0)
    }
  })

  it('opens migrated G2 lessons in golden and keeps the L02 old-entry protection', () => {
    // G2 lessons migrated to the golden workbench (OPS-086/#644) must enter
    // via /golden; G2-U2-L02 is NOT opened yet, so its detail entry stays on
    // the old classroom route (no /golden) until the host capability lands.
    for (const id of ['G2-U1-L01', 'G2-U1-L02', 'G2-U1-L03', 'G2-U1-L04', 'G2-U2-L01', 'G2-U2-L03', 'G2-U3-L01']) {
      const detail = getCourseDetailView(id)!
      expect(detail.trialRoute, id).toBe(`/learn/scratch-lab/${id}/golden`)
      expect(detail.documentNavigation, id).toBe(true)
    }
    const l02 = getCourseDetailView('G2-U2-L02')!
    expect(l02.trialRoute).toBe('/learn/scratch-lab/G2-U2-L02')
    expect(l02.trialRoute).not.toContain('/golden')
    expect(l02.documentNavigation).toBe(false)
  })

  it('leaves the other catalog tracks on legacy and returns null for unknown lessons', () => {
    expect(UNIFIED_DETAIL_LESSON_IDS.has('P0-U1-L01')).toBe(false)
    expect(UNIFIED_DETAIL_LESSON_IDS.has('G0-NOT-A-LESSON')).toBe(false)
    expect(getCourseDetailView('G0-NOT-A-LESSON')).toBeNull()
  })
})

describe('OPS-102 detail steps from real classroom data (33 lessons)', () => {
  const ids33 = [
    'G1-U1-L03','G1-U1-L04','G1-U1-L05','G1-U1-L06',
    'G1-U2-L01','G1-U2-L02','G1-U2-L03','G1-U2-L04','G1-U2-L05','G1-U2-L06',
    'G1-U3-L01','G1-U3-L02','G1-U3-L03','G1-U3-L04','G1-U3-L05','G1-U3-L06',
    'G1-U4-L01','G1-U4-L02','G1-U4-L03','G1-U4-L04','G1-U4-L05','G1-U4-L06',
    'G2-U3-L03','G2-U3-L04','G2-U3-L05','G2-U3-L06',
    'P0-U1-L01','P0-U1-L02','P0-U1-L03','P0-U1-L04','P0-U1-L05','P0-U1-L06',
    'A0-U1-L01',
  ]
  it('every one of the 33 lessons now has non-empty real steps', () => {
    expect(ids33).toHaveLength(33)
    for (const id of ids33) {
      const detail = getCourseDetailView(id)
      expect(detail, id).not.toBeNull()
      expect(detail!.steps.length, id).toBeGreaterThan(0)
      for (const step of detail!.steps) expect(step.title.length, `${id}/${step.id}`).toBeGreaterThan(0)
    }
  })
  it('G2 Studio route uses classroom level titles (L05 has 3 levels)', () => {
    expect(getCourseDetailView('G2-U3-L03')!.steps.map((s) => s.title)).toEqual(['先猜一猜', '自己搭程序', '只出现在右半边', '只出现在正中间'])
    expect(getCourseDetailView('G2-U3-L05')!.steps).toHaveLength(3)
  })
  it('A0 steps come from classify task data and entry route is registered', () => {
    const detail = getCourseDetailView('A0-U1-L01')!
    expect(detail.steps.map((s) => s.title)).toContain('给 6 种工具分类')
    expect(detail.trialRoute).toBe('/learn/classify-lab/A0-U1-L01')
  })
})
