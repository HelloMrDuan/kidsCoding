import { beforeEach, describe, expect, it } from 'vitest'

import { gridDraftKey } from '@/features/lessons/grid/grid-draft'
import { scopedLessonDraftKey } from '@/features/lessons/scoped-draft-key'
import { recordCourseCompletion } from '@/features/progress/course-completion'

import { detectEntryState } from './course-detail-cta'

const OWNER = 'guest:11111111-1111-4111-8111-111111111111'
const OTHER = 'guest:22222222-2222-4222-8222-222222222222'

describe('OPS-083 course-detail CTA entry state', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('registered completion outranks a retained draft (grid + story envelope)', () => {
    // G0 grid draft retained after real completion.
    window.localStorage.setItem(gridDraftKey('G0-U1-L01', OWNER), JSON.stringify({ stepIndex: 0 }))
    recordCourseCompletion(OWNER, 'G0-U1-L01')
    expect(detectEntryState('G0-U1-L01', OWNER)).toBe('replay')

    // G1 story-envelope draft retained after real completion.
    window.localStorage.setItem(
      scopedLessonDraftKey(OWNER, 'kidscoding-draft:G1-U1-L01'),
      JSON.stringify({ stepIndex: 0 }),
    )
    recordCourseCompletion(OWNER, 'G1-U1-L01')
    expect(detectEntryState('G1-U1-L01', OWNER)).toBe('replay')
  })

  it('draft without completion stays continue; neither stays start; other owner unaffected', () => {
    window.localStorage.setItem(gridDraftKey('G0-U1-L01', OWNER), JSON.stringify({ stepIndex: 0 }))
    expect(detectEntryState('G0-U1-L01', OWNER)).toBe('continue')

    recordCourseCompletion(OWNER, 'G0-U1-L01')
    expect(detectEntryState('G0-U1-L01', OTHER)).toBe('start')
    expect(detectEntryState('G0-U1-L02', OWNER)).toBe('start')
  })
})
