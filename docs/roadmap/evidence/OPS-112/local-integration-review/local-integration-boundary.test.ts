import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPythonUnitLesson, getPythonUnitProject } from './p0-u2-unit-catalog'
import { openCourseIds } from '@/features/progress/course-completion'
import { P0_U2_L01_VOICE } from './p0-u2-l01-voice'
import { findCoachAudio, coachAudioIndex } from '@/features/lessons/voice/coach-audio'
import { isCourseReleased } from '@/features/curriculum/course-release-gate'
const blockedUnits=['P1-U3','P1-U4']
describe('OPS-112 local source-only integration (no authorization to publish)',()=>{
  afterEach(()=>vi.unstubAllEnvs())
  it('does not register either Pygame unit even when old review switches are on',()=>{
    for(const k of ['KC_P1_STUDIO_PREVIEW','KC_P0_U2_L01_PREVIEW','KC_P0_U2_UNIT_PREVIEW','KC_P0_U3_L01_PREVIEW','KC_P0_U3_UNIT_PREVIEW','KC_P0_U4_L01_PREVIEW','KC_P0_U4_UNIT_PREVIEW','KC_P0_U1_PROJECT_PREVIEW','KC_UNRELEASED_COURSE_PREVIEW'])vi.stubEnv(k,'1')
    for(const unit of blockedUnits){
      expect(getPythonUnitProject(unit)).toBeUndefined()
      for(let i=1;i<=6;i++){
        const id=unit+'-L0'+i
        expect(getPythonUnitLesson(id)).toBeUndefined()
        expect(openCourseIds()).not.toContain(id)
      }
    }
    expect(getPythonUnitLesson('P1-U1-L01')).toBeTruthy()
    expect(isCourseReleased('P1-U1-L01')).toBe(true)
    expect(openCourseIds()).toHaveLength(102)
  })
  it('keeps the two unapproved pilot recordings outside the retained main audio index',()=>{
    expect(coachAudioIndex.entries).toHaveLength(3870)
    const {opening,tasks}=P0_U2_L01_VOICE
    for(const entry of [opening,tasks[0].task]){
      expect(findCoachAudio(entry)).toBeNull()
      expect(coachAudioIndex.entries.find(v=>v.audioKey===entry.audioKey)).toBeUndefined()
    }
  })
})
