import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GuardianConsentButton } from './guardian-consent-button'

const refresh = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh,
  }),
}))

const resolvedOwner = vi.hoisted(() => ({ current: 'user:account-123' as string | null }))
vi.mock('@/features/lessons/use-resolved-draft-owner', () => ({
  useResolvedDraftOwner: () => resolvedOwner.current,
}))

describe('guardian consent button', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resolvedOwner.current = 'user:account-123'
  })

  it('posts the grant and refreshes the status on success', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ owner: 'user:account-123', progressGranted: true }) })
    vi.stubGlobal('fetch', fetchImpl)
    const onConsentGranted = vi.fn()
    window.addEventListener('kc-guardian-consent-granted', onConsentGranted)
    render(<GuardianConsentButton />)
    fireEvent.click(screen.getByTestId('guardian-consent-grant'))
    await waitFor(() => {
      expect(fetchImpl).toHaveBeenCalledWith('/api/guardian-consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedOwner: 'user:account-123', consentScopeVersion: 2 }),
      })
    })
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled()
    })
    // F-02: granting consent immediately triggers progress sync.
    expect(onConsentGranted).toHaveBeenCalledTimes(1)
    window.removeEventListener('kc-guardian-consent-granted', onConsentGranted)
    expect(screen.queryByText('确认失败，请重试。')).toBeNull()
  })

  it('shows a retry note and does not refresh when the grant fails', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) })
    vi.stubGlobal('fetch', fetchImpl)
    render(<GuardianConsentButton />)
    fireEvent.click(screen.getByTestId('guardian-consent-grant'))
    await waitFor(() => {
      expect(screen.getByText('确认失败，请重试。')).toBeTruthy()
    })
    expect(refresh).not.toHaveBeenCalled()
  })
  it('fails closed without a confirmed user owner (stale page / signed out)', async () => {
    resolvedOwner.current = null
    const fetchImpl = vi.fn()
    vi.stubGlobal('fetch', fetchImpl)
    render(<GuardianConsentButton />)
    fireEvent.click(screen.getByTestId('guardian-consent-grant'))
    await waitFor(() => {
      expect(screen.getByText('确认失败，请重试。')).toBeTruthy()
    })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('does not trigger sync when the grant confirms another account', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ owner: 'user:other-user', progressGranted: true }),
    })
    vi.stubGlobal('fetch', fetchImpl)
    const onConsentGranted = vi.fn()
    window.addEventListener('kc-guardian-consent-granted', onConsentGranted)
    render(<GuardianConsentButton />)
    fireEvent.click(screen.getByTestId('guardian-consent-grant'))
    await waitFor(() => {
      expect(screen.getByText('确认失败，请重试。')).toBeTruthy()
    })
    expect(onConsentGranted).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    window.removeEventListener('kc-guardian-consent-granted', onConsentGranted)
  })
})
