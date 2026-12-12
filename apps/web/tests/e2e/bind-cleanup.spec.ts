import { expect, test } from '@playwright/test'

import {
  ONBOARDING_SESSION_STORAGE_KEY,
  GUEST_PROGRESS_STORAGE_KEY,
  seedGuestProgress,
  seedOnboardingSession,
} from './_fixtures/progress'

async function mockSupabaseAuthSuccess(page: import('@playwright/test').Page) {
  // The GoTrue client fetches settings on init and appends query strings to
  // otp/verify, so match by path via RegExp rather than exact glob.
  await page.route(/\/auth\/v1\/settings/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ external: { email: true, phone: true } }),
    })
  })
  await page.route(/\/auth\/v1\/otp/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    })
  })
  await page.route(/\/auth\/v1\/verify/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'fake-access-token',
        refresh_token: 'fake-refresh-token',
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: 'fake-user-id', email: 'family@example.com' },
      }),
    })
  })
}


// OPS-091: progress/onboarding live under owner-scoped keys; bind cleanup
// removes the scoped copies and intentionally retains the legacy originals.
async function seedScopedGuestData(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    const owner = (await (await fetch('/api/lesson-draft-owner', { cache: 'no-store' })).json()).owner as string
    const enc = encodeURIComponent(owner)
    window.localStorage.setItem(`kids-progress-owner-v1:${enc}:kc-progress`, window.localStorage.getItem('kc-progress') ?? '{}')
    window.localStorage.setItem(`kids-lesson-owner-v1:${enc}:kc-onboarding`, window.localStorage.getItem('kc-onboarding') ?? '{}')
  })
}

async function scopedGuestData(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const keys = Object.keys(window.localStorage)
    return {
      progress: keys.some((k) => k.startsWith('kids-progress-owner-v1:') && k.endsWith(':kc-progress')),
      onboarding: keys.some((k) => k.startsWith('kids-lesson-owner-v1:') && k.endsWith(':kc-onboarding')),
    }
  })
}

test.describe('bind account local cleanup', () => {
  test('clears owner-scoped kc-progress and kc-onboarding after a successful bind (legacy originals retained)', async ({
    page,
  }) => {
    await seedGuestProgress(page)
    await seedOnboardingSession(page)
    await mockSupabaseAuthSuccess(page)

    await page.route(/\/api\/bind-account$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      })
    })

    await page.goto('/auth/bind')
    await seedScopedGuestData(page)

    await page.getByLabel('邮箱或手机号').fill('family@example.com')
    await page.getByRole('button', { name: '发送验证码' }).click()
    await expect(page.getByTestId('bind-account-submit')).toBeVisible()

    await page.getByLabel('验证码').fill('123456')
    await page.getByTestId('bind-account-submit').click()

    await page.waitForURL('**/parent/overview', { timeout: 10_000 })

    // Scoped copies are cleared; legacy originals are retained by design.
    expect(await scopedGuestData(page)).toEqual({ progress: false, onboarding: false })
    expect(
      await page.evaluate(
        (k) => window.localStorage.getItem(k),
        GUEST_PROGRESS_STORAGE_KEY,
      ),
    ).not.toBeNull()
    expect(
      await page.evaluate(
        (k) => window.localStorage.getItem(k),
        ONBOARDING_SESSION_STORAGE_KEY,
      ),
    ).not.toBeNull()
  })

  test('keeps local data when the bind-account API fails', async ({ page }) => {
    await seedGuestProgress(page)
    await seedOnboardingSession(page)
    await mockSupabaseAuthSuccess(page)

    await page.route(/\/api\/bind-account$/, async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'missing-guest-snapshot' }),
      })
    })

    await page.goto('/auth/bind')

    await page.getByLabel('邮箱或手机号').fill('family@example.com')
    await page.getByRole('button', { name: '发送验证码' }).click()
    await page.getByLabel('验证码').fill('123456')
    await page.getByTestId('bind-account-submit').click()

    await expect(page.getByTestId('bind-account-error')).toBeVisible()

    expect(
      await page.evaluate(
        (k) => window.localStorage.getItem(k),
        GUEST_PROGRESS_STORAGE_KEY,
      ),
    ).not.toBeNull()
    expect(
      await page.evaluate(
        (k) => window.localStorage.getItem(k),
        ONBOARDING_SESSION_STORAGE_KEY,
      ),
    ).not.toBeNull()
  })

  test('keeps local data when otp verification fails', async ({ page }) => {
    await seedGuestProgress(page)
    await seedOnboardingSession(page)

    await page.route(/\/auth\/v1\/settings/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ external: { email: true, phone: true } }),
      })
    })
    await page.route(/\/auth\/v1\/otp/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
    })
    await page.route(/\/auth\/v1\/verify/, async (route) => {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
    })

    await page.goto('/auth/bind')

    await page.getByLabel('邮箱或手机号').fill('family@example.com')
    await page.getByRole('button', { name: '发送验证码' }).click()
    await page.getByLabel('验证码').fill('000000')
    await page.getByTestId('bind-account-submit').click()

    await expect(page.getByTestId('bind-account-error')).toBeVisible()

    expect(
      await page.evaluate(
        (k) => window.localStorage.getItem(k),
        GUEST_PROGRESS_STORAGE_KEY,
      ),
    ).not.toBeNull()
    expect(
      await page.evaluate(
        (k) => window.localStorage.getItem(k),
        ONBOARDING_SESSION_STORAGE_KEY,
      ),
    ).not.toBeNull()
  })
})
