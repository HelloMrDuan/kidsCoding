import { describe, expect, it } from 'vitest'

import { g0u2EventLessons } from '@/content/curriculum/g0-u2-event-lessons'
import { g0u3EventLessons } from '@/content/curriculum/g0-u3-event-loop-lessons'
import { getPracticeStepFor } from '@/content/curriculum/practice-steps'

import { buildEventCoach } from '../event-v3/event-v3-coach'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from '../event-v3/event-v3-lessons'
import { buildGridCoach } from '../grid-v3/grid-v3-coach'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from '../grid-v3/grid-v3-lessons'
import { buildLaunchCoach } from '../launch-v3/launch-v3-coach'
import { getLaunchV3Lesson, LAUNCH_V3_LESSON_IDS } from '../launch-v3/launch-v3-lessons'
import { createHint } from './step-coach'

function expectNoLaterTitle(coach: { question?: string; hints: string[] }, laterTitles: string[]) {
  const text = [coach.question ?? '', ...coach.hints].join('\n')
  for (const title of laterTitles) expect(text).not.toContain(title)
  expect(text).not.toMatch(/走完 \d+ 关/)
  expect(text).not.toMatch(/第 \d+ 关（/)
}

describe('OPS-058 grid current-step coaching (10 lessons / 50 steps)', () => {
  it('builds a card for every step and never leaks a later step title', () => {
    let steps = 0
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        steps += 1
        const coach = buildGridCoach(lesson, step, index)
        expect(coach.hints).toHaveLength(3)
        expect(coach.question).toBeTruthy()
        for (const hint of coach.hints) expect(hint.trim().length).toBeGreaterThan(0)
        expectNoLaterTitle(coach, lesson.steps.slice(index + 1).map((item) => item.title))
      })
    }
    expect(steps).toBe(50)
  })

  it('maps the six real teaching kinds without inventing a new one', () => {
    const kinds = new Set<string>()
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const { kind } = buildGridCoach(lesson, step, index)
        kinds.add(kind)
        if (step.kind === 'error-lab') expect(kind).toBe('debug')
        else if (step.kind === 'creative') expect(kind).toBe('create')
        else if (step.kind === 'practice-a' || step.kind === 'practice-b') expect(kind).toBe('solo')
        else if (step.title.includes('回顾')) expect(kind).toBe('review')
        else expect(kind).toBe(index === 0 ? 'learn' : 'apply')
      })
    }
    // Grid steps start with the designed error lab, so 学一学 / 想一想 come from
    // the launch lessons; the four kinds below really occur in the grid suite.
    expect([...kinds].sort()).toEqual(['apply', 'create', 'debug', 'solo'])
  })

  it('independent practice keeps only the first two observation hints and adds a self-try hint', () => {
    const lesson = getGridV3Lesson('G0-U1-L05')!
    const index = lesson.steps.findIndex((step) => step.kind === 'practice-a')
    const step = lesson.steps[index]
    const coach = buildGridCoach(lesson, step, index)
    expect(coach.kind).toBe('solo')
    expect(coach.hints.slice(0, 2)).toEqual(step.hints.slice(0, 2))
    expect(coach.hints[2]).not.toBe(step.hints[2])
    expect(coach.hints[2]).toContain('先自己拼一次')
  })

  it('creative steps close with an open-ended, non-answer hint', () => {
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      const index = lesson.steps.findIndex((step) => step.kind === 'creative')
      if (index < 0) continue
      const step = lesson.steps[index]
      expect(buildGridCoach(lesson, step, index).hints[2]).toBe(createHint())
    }
  })
})

describe('OPS-058 event current-step coaching (8 lessons / 40 steps)', () => {
  it('builds a card for every step and never leaks a later step title', () => {
    let steps = 0
    for (const id of EVENT_V3_LESSON_IDS) {
      const lesson = getEventV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        steps += 1
        const coach = buildEventCoach(lesson, step, index)
        expect(coach.hints).toHaveLength(3)
        expect(coach.question).toBeTruthy()
        for (const hint of coach.hints) expect(hint.trim().length).toBeGreaterThan(0)
        expectNoLaterTitle(coach, lesson.steps.slice(index + 1).map((item) => item.title))
      })
    }
    expect(steps).toBe(40)
  })

  it('maps practice, error-lab and creative to solo / debug / create', () => {
    for (const lesson of [...Object.values(g0u2EventLessons), ...Object.values(g0u3EventLessons)]) {
      lesson.steps.forEach((step, index) => {
        const { kind } = buildEventCoach(lesson, step, index)
        if (step.kind === 'error-lab') expect(kind).toBe('debug')
        else if (step.kind === 'creative') expect(kind).toBe('create')
        else if (step.kind.startsWith('practice')) expect(kind).toBe('solo')
      })
    }
  })

  it('practice never repeats the third data hint, which may give the full answer', () => {
    const lesson = g0u2EventLessons['G0-U2-L03']
    const index = lesson.steps.findIndex((step) => step.kind === 'practice-a')
    const step = lesson.steps[index]
    const coach = buildEventCoach(lesson, step, index)
    expect(coach.hints[2]).not.toBe(step.hints[2])
    expect(coach.hints[2]).toContain('先自己拼一次')
  })
})

describe('OPS-058 launch current-step coaching (11 lessons / 47 steps)', () => {
  it('builds a card for every step and never uses the lesson-level hint layers', () => {
    let steps = 0
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        steps += 1
        const coach = buildLaunchCoach(id, index)
        expect(coach).not.toBeNull()
        expect(coach!.hints).toHaveLength(3)
        expect(coach!.question).toBeTruthy()
        for (const hint of coach!.hints) expect(hint.trim().length).toBeGreaterThan(0)
        expectNoLaterTitle(coach!, lesson.steps.slice(index + 1).map((item) => item.title))
        for (const layer of lesson.hintLayers) expect(coach!.hints).not.toContain(layer.copy)
      })
    }
    expect(steps).toBe(47)
  })

  it('lesson-12 step 1 asks the real prediction question instead of leaking the bear-distance answer', () => {
    const lesson = getLaunchV3Lesson('lesson-12-graduation-show')!
    const coach = buildLaunchCoach('lesson-12-graduation-show', 0)!
    expect(coach.kind).toBe('review')
    expect(coach.question).toContain('切换角色后，谁还会再走')
    expect(coach.hints.join('\n')).not.toContain('小熊的距离')
    expect(coach.hints.join('\n')).not.toContain(lesson.hintLayers[0].copy)
  })

  it('practice steps use their own question and put their hint at tier 3', () => {
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const practice = getPracticeStepFor(id, step)
        if (!practice) return
        const coach = buildLaunchCoach(id, index)!
        expect(coach.kind).toBe('solo')
        expect(coach.question).toBe(practice.question)
        expect(coach.hints[2]).toBe(practice.hint)
      })
    }
  })

  it('duo lessons keep their observation step, mistake step and create step distinct', () => {
    for (const id of LAUNCH_V3_LESSON_IDS) {
      if (!id.startsWith('lesson-10') && !id.startsWith('lesson-11') && !id.startsWith('lesson-12')) continue
      expect(buildLaunchCoach(id, 0)!.kind).toBe('review')
      expect(buildLaunchCoach(id, 3)!.kind).toBe('debug')
      expect(buildLaunchCoach(id, 4)!.kind).toBe('create')
      expect(buildLaunchCoach(id, 4)!.hints[2]).toBe(createHint())
    }
  })

  it('unregistered lessons and out-of-range steps return null (fail-closed)', () => {
    expect(buildLaunchCoach('lesson-01-forest-hello', 0)).toBeNull()
    expect(buildLaunchCoach('lesson-03-forest-story', 99)).toBeNull()
  })
})

describe('OPS-058 all 29 lessons together cover the six approved teaching kinds', () => {
  it('学一学 / 想一想 / 试一试 / 自己做 / 找一找 / 创一创 all occur in real steps', () => {
    const kinds = new Set<string>()
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => kinds.add(buildGridCoach(lesson, step, index).kind))
    }
    for (const id of EVENT_V3_LESSON_IDS) {
      const lesson = getEventV3Lesson(id)!
      lesson.steps.forEach((step, index) => kinds.add(buildEventCoach(lesson, step, index).kind))
    }
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((_, index) => kinds.add(buildLaunchCoach(id, index)!.kind))
    }
    expect([...kinds].sort()).toEqual(['apply', 'create', 'debug', 'learn', 'review', 'solo'])
  })
})
