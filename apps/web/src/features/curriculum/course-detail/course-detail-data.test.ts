import { describe, expect, it } from 'vitest'

import { curriculumTracks } from '@/features/curriculum/full-catalog-access'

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

  it('leaves the other catalog tracks on legacy and returns null for unknown lessons', () => {
    expect(UNIFIED_DETAIL_LESSON_IDS.has('P0-U1-L01')).toBe(false)
    expect(UNIFIED_DETAIL_LESSON_IDS.has('G0-NOT-A-LESSON')).toBe(false)
    expect(getCourseDetailView('G0-NOT-A-LESSON')).toBeNull()
  })
})
