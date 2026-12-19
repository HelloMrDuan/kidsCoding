import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  owner: null as string | null,
  signOut: vi.fn(),
  getSession: vi.fn(),
}))

vi.mock('@/features/lessons/use-resolved-draft-owner', () => ({
  useResolvedDraftOwner: () => mocks.owner,
}))
vi.mock('@/lib/supabase/browser', () => ({
  createBrowserSupabaseClient: () => ({
    auth: { signOut: mocks.signOut, getSession: mocks.getSession },
  }),
}))

import { AccountMenu } from './account-menu'

describe('account menu (OPS-103 F-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.owner = null
    mocks.signOut.mockResolvedValue({ error: null })
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
  })

  it('guest sees the bind entry and no sign-out', () => {
    mocks.owner = 'guest:abc'
    render(<AccountMenu />)
    expect(screen.getByTestId('account-menu-guest')).toBeTruthy()
    expect(screen.queryByTestId('account-sign-out')).toBeNull()
  })

  it('unknown identity fails closed to the guest entry', () => {
    mocks.owner = null
    render(<AccountMenu />)
    expect(screen.getByTestId('account-menu-guest')).toBeTruthy()
    expect(screen.queryByTestId('account-menu-button')).toBeNull()
  })

  it('signed-in user can open the menu and sign out once the session is verified gone', async () => {
    mocks.owner = 'user:account-123'
    render(<AccountMenu />)
    fireEvent.click(screen.getByTestId('account-menu-button'))
    expect(screen.getByTestId('account-menu-parent')).toBeTruthy()
    fireEvent.click(screen.getByTestId('account-sign-out'))
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(mocks.getSession).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('account-sign-out-error')).toBeNull()
  })

  it('signOut error is surfaced and the user is not navigated away', async () => {
    mocks.owner = 'user:account-123'
    mocks.signOut.mockResolvedValue({ error: new Error('network-down') })
    render(<AccountMenu />)
    fireEvent.click(screen.getByTestId('account-menu-button'))
    fireEvent.click(screen.getByTestId('account-sign-out'))
    const alert = await screen.findByTestId('account-sign-out-error')
    expect(alert.textContent).toContain('退出失败')
    expect(mocks.getSession).not.toHaveBeenCalled()
    // Menu still shows the signed-in state; retry stays possible.
    expect(screen.getByTestId('account-sign-out')).toBeTruthy()
    expect((screen.getByTestId('account-sign-out') as HTMLButtonElement).disabled).toBe(false)
  })

  it('a session that survives signOut is treated as failure, not success', async () => {
    mocks.owner = 'user:account-123'
    mocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'account-123' } } },
      error: null,
    })
    render(<AccountMenu />)
    fireEvent.click(screen.getByTestId('account-menu-button'))
    fireEvent.click(screen.getByTestId('account-sign-out'))
    const alert = await screen.findByTestId('account-sign-out-error')
    expect(alert.textContent).toContain('退出失败')
  })

  it('identity change drops the stale signed-in menu (shared identity source)', () => {
    mocks.owner = 'user:account-123'
    const { rerender } = render(<AccountMenu />)
    fireEvent.click(screen.getByTestId('account-menu-button'))
    expect(screen.getByTestId('account-sign-out')).toBeTruthy()
    // Another tab switched account: shared source revalidates to unknown,
    // then to the new account. No stale A state may remain.
    mocks.owner = null
    rerender(<AccountMenu />)
    expect(screen.queryByTestId('account-sign-out')).toBeNull()
    expect(screen.getByTestId('account-menu-guest')).toBeTruthy()
    mocks.owner = 'user:account-999'
    rerender(<AccountMenu />)
    expect(screen.getByTestId('account-menu-button')).toBeTruthy()
    expect(screen.queryByTestId('account-sign-out')).toBeNull()
  })
})
