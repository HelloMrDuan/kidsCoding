import { afterEach, describe, expect, it } from 'vitest'
import { isCourseReleased, UNRELEASED_COURSE_IDS } from './course-release-gate'
describe('OPS-100 course release gate', () => {
  afterEach(() => { delete process.env.KC_UNRELEASED_COURSE_PREVIEW })
  it('G2-U2-L02 未开放，普通用户不可绕过', () => {
    expect(UNRELEASED_COURSE_IDS.has('G2-U2-L02')).toBe(true)
    expect(isCourseReleased('G2-U2-L02')).toBe(false)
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
