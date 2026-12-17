import { describe, expect, it } from 'vitest'

import { launchLessons } from '@/content/curriculum/launch-lessons'
import { defaultGuestProgress, type GuestProgress } from './local-progress'
import { recommendLaunchLesson } from './map-recommendation'

const lessons = [...launchLessons].sort((a, b) => a.sortOrder - b.sortOrder)
const progress = (patch: Partial<GuestProgress>): GuestProgress => ({
  ...defaultGuestProgress,
  ...patch,
})

describe('recommendLaunchLesson (single map rule)', () => {
  it('new learner starts at first lesson', () => {
    expect(recommendLaunchLesson(lessons, progress({}), false)?.id).toBe(lessons[0].id)
  })

  it('skip-ahead: recorded current incomplete lesson wins over earlier gaps', () => {
    const target = lessons[5]
    const p = progress({
      currentLessonId: target.id,
      completedLessonIds: [lessons[0].id],
    })
    expect(recommendLaunchLesson(lessons, p, true)?.id).toBe(target.id)
  })

  it('history: formal-course completions never complete launch lessons (no alias)', () => {
    const p = progress({
      currentLessonId: lessons[0].id,
      completedCourseIds: ['G0-U1-L01'],
    })
    expect(recommendLaunchLesson(lessons, p, false)?.id).toBe(lessons[0].id)
  })

  it('access: locked current falls back to first incomplete playable', () => {
    const locked = { ...lessons[5], phase: 'course' as const }
    const withLocked = lessons.map((l) => (l.id === locked.id ? locked : l))
    const p = progress({ currentLessonId: locked.id })
    const rec = recommendLaunchLesson(withLocked, p, false)
    expect(rec?.phase).toBe('trial')
    expect(rec?.id).not.toBe(locked.id)
  })

  it('access: all remaining locked falls back to first incomplete (lock screen)', () => {
    const mixed = lessons.map((l, i) => (i < 3 ? l : { ...l, phase: 'course' as const }))
    const trialIds = mixed.filter((l) => l.phase === 'trial').map((l) => l.id)
    const p = progress({ completedLessonIds: trialIds, currentLessonId: trialIds[0] })
    const rec = recommendLaunchLesson(mixed, p, false)
    expect(rec?.phase).toBe('course')
    expect(trialIds).not.toContain(rec?.id)
  })

  it('all complete: re-study entry is recorded current lesson', () => {
    const p = progress({
      completedLessonIds: lessons.map((l) => l.id),
      currentLessonId: lessons[3].id,
    })
    expect(recommendLaunchLesson(lessons, p, true)?.id).toBe(lessons[3].id)
  })

  it('completed current advances to next incomplete', () => {
    const p = progress({
      completedLessonIds: [lessons[0].id, lessons[1].id],
      currentLessonId: lessons[1].id,
    })
    expect(recommendLaunchLesson(lessons, p, true)?.id).toBe(lessons[2].id)
  })
})

describe('OPS-100 历史进度裁定', () => {
  it('01未完成/02已完成保留，推荐回到01不补齐不清记录', () => {
    const p = progress({ completedLessonIds: [lessons[1].id] })
    expect(recommendLaunchLesson(lessons, p, false)?.id).toBe(lessons[0].id)
    expect(p.completedLessonIds).toEqual([lessons[1].id])
  })
  it('非连续完成：推荐首个未完成', () => {
    const p = progress({ completedLessonIds: [lessons[0].id, lessons[2].id, lessons[4].id] })
    expect(recommendLaunchLesson(lessons, p, false)?.id).toBe(lessons[1].id)
  })
  it('账号迁移混合记录只认真实ID', () => {
    const p = progress({ completedLessonIds: [lessons[1].id], completedCourseIds: ['G0-U1-L01', lessons[0].id] })
    // lessons[0] 以真实ID出现在统一集合则算完成，推荐跳到03
    expect(recommendLaunchLesson(lessons, p, false)?.id).toBe(lessons[2].id)
  })
  it('全部完成推荐末节重学', () => {
    const p = progress({ completedLessonIds: lessons.map((l) => l.id), currentLessonId: lessons.at(-1)?.id })
    expect(recommendLaunchLesson(lessons, p, false)?.id).toBe(lessons.at(-1)?.id)
  })
})
