import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const signOut = vi.fn().mockResolvedValue({ error: null })
vi.mock('@/lib/supabase/browser', () => ({
  createBrowserSupabaseClient: () => ({ auth: { signOut } }),
}))

import { AccountMenu } from './account-menu'

describe('account menu (OPS-103)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('guest sees the bind entry and no sign-out', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ owner: 'guest:abc' }),
    }))
    render(<AccountMenu />)
    await waitFor(() => expect(screen.getByTestId('account-menu-guest')).toBeTruthy())
    expect(screen.queryByTestId('account-sign-out')).toBeNull()
  })

  it('signed-in user can open the menu and sign out', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ owner: 'user:account-123' }),
    }))
    render(<AccountMenu />)
    const button = await screen.findByTestId('account-menu-button')
    fireEvent.click(button)
    expect(screen.getByTestId('account-menu-parent')).toBeTruthy()
    fireEvent.click(screen.getByTestId('account-sign-out'))
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1))
  })

  it('unknown identity fails closed to the guest entry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    render(<AccountMenu />)
    await waitFor(() => expect(screen.getByTestId('account-menu-guest')).toBeTruthy())
    expect(screen.queryByTestId('account-menu-button')).toBeNull()
  })
})
