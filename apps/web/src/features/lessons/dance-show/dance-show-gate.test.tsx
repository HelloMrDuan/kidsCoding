import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { DanceShowNotOpen, danceShowPreviewEnabled } from './dance-show-gate'

describe('dance-show gate', () => {
  afterEach(() => { delete process.env.KC_DANCE_SHOW_PREVIEW })

  it('is closed by default (noindex is not access control)', () => {
    expect(danceShowPreviewEnabled()).toBe(false)
    process.env.KC_DANCE_SHOW_PREVIEW = '0'
    expect(danceShowPreviewEnabled()).toBe(false)
  })

  it('opens only with explicit preview flag', () => {
    process.env.KC_DANCE_SHOW_PREVIEW = '1'
    expect(danceShowPreviewEnabled()).toBe(true)
  })

  it('not-open page links back to map/catalog', () => {
    render(<DanceShowNotOpen />)
    expect(screen.getByText(/尚未开放/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '回到学习地图' })).toHaveAttribute('href', '/learn/map')
  })
})
