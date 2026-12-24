import { afterEach, describe, expect, it, vi } from 'vitest'
import { P1_PILOT_IDS, PYTHON_UNIT_PILOT_IDS, PYTHON_U3_PILOT_IDS, PYTHON_U4_PILOT_IDS } from '@/features/python-lab/p0-u2-unit-model'
import { isCourseReleased, UNRELEASED_COURSE_IDS } from './course-release-gate'
describe('OPS-100 course release gate', () => {
  afterEach(() => { delete process.env.KC_UNRELEASED_COURSE_PREVIEW })
  it('G2-U2-L02 未开放，普通用户不可绕过', () => {
    expect(UNRELEASED_COURSE_IDS.has('G2-U2-L02')).toBe(true)
    expect(isCourseReleased('G2-U2-L02')).toBe(false)
  })
  it('P0 试玩开关与 G2 开关相互独立', () => {
    const previous = process.env.KC_P0_U2_L01_PREVIEW
    try {
      delete process.env.KC_P0_U2_L01_PREVIEW
      expect(isCourseReleased('P0-U2-L01')).toBe(false)
      process.env.KC_UNRELEASED_COURSE_PREVIEW = '1'
      expect(isCourseReleased('P0-U2-L01')).toBe(false)
      delete process.env.KC_UNRELEASED_COURSE_PREVIEW
      process.env.KC_P0_U2_L01_PREVIEW = '1'
      expect(isCourseReleased('P0-U2-L01')).toBe(true)
      expect(isCourseReleased('G2-U2-L02')).toBe(false)
    } finally {
      if (previous === undefined) delete process.env.KC_P0_U2_L01_PREVIEW
      else process.env.KC_P0_U2_L01_PREVIEW = previous
    }
  })
  it('其余五课和单元项目只随专属试玩开关放行', () => {
    try {
      vi.stubEnv('KC_P0_U2_L01_PREVIEW','1')
      vi.stubEnv('KC_UNRELEASED_COURSE_PREVIEW','1')
      vi.stubEnv('KC_P0_U2_UNIT_PREVIEW','0')
      expect(PYTHON_UNIT_PILOT_IDS.every(id=>!isCourseReleased(id))).toBe(true)
      vi.stubEnv('KC_P0_U2_UNIT_PREVIEW','1')
      vi.stubEnv('KC_UNRELEASED_COURSE_PREVIEW','0')
      expect(PYTHON_UNIT_PILOT_IDS.every(isCourseReleased)).toBe(true)
      expect(isCourseReleased('G2-U2-L02')).toBe(false)
    } finally { vi.unstubAllEnvs() }
  })
  it('U3 首课使用独立的试玩开关', () => {
    try {
      vi.stubEnv('KC_P0_U2_UNIT_PREVIEW', '1')
      vi.stubEnv('KC_P0_U3_L01_PREVIEW', '0')
      vi.stubEnv('KC_P0_U3_UNIT_PREVIEW', '0')
      expect(PYTHON_U3_PILOT_IDS.every(id => !isCourseReleased(id))).toBe(true)
      vi.stubEnv('KC_P0_U2_UNIT_PREVIEW', '0')
      vi.stubEnv('KC_P0_U3_L01_PREVIEW', '1')
      expect(isCourseReleased('P0-U3-L01')).toBe(true)
      expect(isCourseReleased('P0-U3-PROJECT')).toBe(false)
      vi.stubEnv('KC_P0_U3_L01_PREVIEW', '0')
      vi.stubEnv('KC_P0_U3_UNIT_PREVIEW', '1')
      expect(PYTHON_U3_PILOT_IDS.every(isCourseReleased)).toBe(true)
      expect(isCourseReleased('P0-U2-L06')).toBe(false)
      expect(isCourseReleased('G2-U2-L02')).toBe(false)
    } finally { vi.unstubAllEnvs() }
  })
  it('P0 项目、U4 和 P1 各自受控，通用预览开关无法放行', () => {
    try {
      vi.stubEnv('KC_UNRELEASED_COURSE_PREVIEW', '1')
      vi.stubEnv('KC_P0_U1_PROJECT_PREVIEW', '0')
      vi.stubEnv('KC_P0_U4_UNIT_PREVIEW', '0')
      vi.stubEnv('KC_P0_U4_L01_PREVIEW', '0')
      vi.stubEnv('KC_P1_STUDIO_PREVIEW', '0')
      const ids = ['P0-U1-PROJECT', 'P0-U4-L01', ...PYTHON_U4_PILOT_IDS, ...P1_PILOT_IDS]
      expect(ids.every(id => UNRELEASED_COURSE_IDS.has(id) && !isCourseReleased(id))).toBe(true)
      vi.stubEnv('KC_UNRELEASED_COURSE_PREVIEW', '0')
      vi.stubEnv('KC_P1_STUDIO_PREVIEW', '1')
      expect(P1_PILOT_IDS.every(isCourseReleased)).toBe(true)
      expect(isCourseReleased('P0-U1-PROJECT')).toBe(false)
      expect(PYTHON_U4_PILOT_IDS.some(isCourseReleased)).toBe(false)
      expect(isCourseReleased('G2-U2-L02')).toBe(false)
      vi.stubEnv('KC_P0_U1_PROJECT_PREVIEW', '1')
      vi.stubEnv('KC_P0_U4_UNIT_PREVIEW', '1')
      expect(ids.every(isCourseReleased)).toBe(true)
    } finally { vi.unstubAllEnvs() }
  })
  it('已开放课程不受影响', () => {
    expect(isCourseReleased('G2-U2-L01')).toBe(true)
    expect(isCourseReleased('G1-U1-L01')).toBe(true)
  })
  it('内部预览显式开启才放行', () => {
    process.env.KC_UNRELEASED_COURSE_PREVIEW = '1'
    expect(isCourseReleased('G2-U2-L02')).toBe(true)
    process.env.KC_UNRELEASED_COURSE_PREVIEW = '0'
    expect(isCourseReleased('G2-U2-L02')).toBe(false)
  })
})

import { render, screen } from '@testing-library/react'
import { CourseNotOpen } from './course-release-gate'
describe('OPS-100 门禁负向/正向（单测层）', () => {
  afterEach(() => { delete process.env.KC_UNRELEASED_COURSE_PREVIEW })
  it('默认关闭：未开放页不渲染课堂、返链回地图/目录', () => {
    render(<CourseNotOpen lessonId="G2-U2-L02" />)
    expect(screen.getByTestId('course-not-open')).toBeTruthy()
    expect(screen.getByText(/尚未开放/)).toBeTruthy()
  })
  it('预览开启：放行（正向）', () => {
    process.env.KC_UNRELEASED_COURSE_PREVIEW = '1'
    expect(isCourseReleased('G2-U2-L02')).toBe(true)
  })
})
