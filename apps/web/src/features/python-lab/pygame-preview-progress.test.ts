import { beforeEach, describe, expect, it } from 'vitest'
import { openCourseIds, recordCourseCompletion, summarizeCourseCompletion, unifiedCompletedIds } from '@/features/progress/course-completion'
import { defaultGuestProgress, readGuestProgress, writeGuestProgress } from '@/features/progress/local-progress'

const A='user:pygame-preview-owner-a'
const B='user:pygame-preview-owner-b'
const previews = ['U3','U4'].flatMap(unit => [...Array.from({length:6},(_,i)=>'P1-'+unit+'-L0'+(i+1)), 'P1-'+unit+'-PROJECT'])

describe('OPS-112 nonpublished Pygame classroom boundary', () => {
  beforeEach(()=>window.localStorage.clear())
  it('pins the exact formal course ID set until explicit release approval', () => {
    expect(openCourseIds().slice().sort()).toMatchInlineSnapshot(`
      [
        "A0-U1-L01",
        "G0-U1-L01",
        "G0-U1-L02",
        "G0-U1-L03",
        "G0-U1-L04",
        "G0-U1-L05",
        "G0-U1-L06",
        "G0-U2-L01",
        "G0-U2-L02",
        "G0-U2-L03",
        "G0-U2-L04",
        "G0-U2-L05",
        "G0-U2-L06",
        "G0-U3-L01",
        "G0-U3-L02",
        "G0-U3-L03",
        "G0-U3-L04",
        "G0-U3-L05",
        "G0-U3-L06",
        "G1-U1-L01",
        "G1-U1-L02",
        "G1-U1-L03",
        "G1-U1-L04",
        "G1-U1-L05",
        "G1-U1-L06",
        "G1-U2-L01",
        "G1-U2-L02",
        "G1-U2-L03",
        "G1-U2-L04",
        "G1-U2-L05",
        "G1-U2-L06",
        "G1-U3-L01",
        "G1-U3-L02",
        "G1-U3-L03",
        "G1-U3-L04",
        "G1-U3-L05",
        "G1-U3-L06",
        "G1-U4-L01",
        "G1-U4-L02",
        "G1-U4-L03",
        "G1-U4-L04",
        "G1-U4-L05",
        "G1-U4-L06",
        "G2-U1-L01",
        "G2-U1-L02",
        "G2-U1-L03",
        "G2-U1-L04",
        "G2-U1-L05",
        "G2-U1-L06",
        "G2-U2-L01",
        "G2-U2-L02",
        "G2-U2-L03",
        "G2-U2-L04",
        "G2-U2-L05",
        "G2-U2-L06",
        "G2-U3-L01",
        "G2-U3-L03",
        "G2-U3-L04",
        "G2-U3-L05",
        "G2-U3-L06",
        "G3-U1-L01",
        "G3-U1-L02",
        "G3-U1-L03",
        "G3-U1-L04",
        "G3-U1-L05",
        "G3-U1-L06",
        "G3-U2-L01",
        "G3-U2-L02",
        "G3-U2-L03",
        "G3-U2-L04",
        "G3-U2-L05",
        "G3-U2-L06",
        "G3-U3-L01",
        "G3-U3-L02",
        "G3-U3-L03",
        "G3-U3-L04",
        "G3-U3-L05",
        "G3-U3-L06",
        "G3-U4-L01",
        "G3-U4-L02",
        "G3-U4-L03",
        "G3-U4-L04",
        "G3-U4-L05",
        "G3-U4-L06",
        "P0-U1-L01",
        "P0-U1-L02",
        "P0-U1-L03",
        "P0-U1-L04",
        "P0-U1-L05",
        "P0-U1-L06",
        "lesson-01-forest-hello",
        "lesson-02-forest-greeting",
        "lesson-03-forest-story",
        "lesson-04-meadow-scene",
        "lesson-05-meadow-order",
        "lesson-06-meadow-story",
        "lesson-07-garden-click",
        "lesson-08-garden-dialogue",
        "lesson-09-garden-story",
        "lesson-10-second-friend",
        "lesson-11-duo-rehearsal",
        "lesson-12-graduation-show",
      ]
    `)
    expect(previews.every(id=>!openCourseIds().includes(id))).toBe(true)
  })
  it('rejects preview completion for both owners, preserves exact saved completion IDs and denominator', () => {
    writeGuestProgress({...defaultGuestProgress,completedLessonIds:['lesson-01-forest-hello'],completedCourseIds:['G0-U1-L01']}, A)
    writeGuestProgress({...defaultGuestProgress,completedCourseIds:['G1-U1-L01']}, B)
    const beforeOpen=openCourseIds().slice().sort()
    const beforeA=readGuestProgress(A),beforeB=readGuestProgress(B)
    for(const p of previews){expect(recordCourseCompletion(A,p)).toBe(false);expect(recordCourseCompletion(B,p)).toBe(false)}
    expect(openCourseIds().slice().sort()).toEqual(beforeOpen)
    expect(unifiedCompletedIds(readGuestProgress(A))).toEqual(unifiedCompletedIds(beforeA))
    expect(unifiedCompletedIds(readGuestProgress(B))).toEqual(unifiedCompletedIds(beforeB))
    expect(summarizeCourseCompletion(readGuestProgress(A))).toEqual(summarizeCourseCompletion(beforeA))
    expect(summarizeCourseCompletion(readGuestProgress(B))).toEqual(summarizeCourseCompletion(beforeB))
  })
})
