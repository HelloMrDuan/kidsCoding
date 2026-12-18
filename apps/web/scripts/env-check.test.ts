import { describe, expect, it } from 'vitest'

import { createEnvCheckReport } from './env-check-core.mjs'

describe('createEnvCheckReport', () => {
  it('marks a half-configured secondary slot as FAIL in production', () => {
    const report = createEnvCheckReport({
      mode: 'production',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb-publishable',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service',
        STRIPE_SECRET_KEY: 'sk_test_123',
        STRIPE_WEBHOOK_SECRET: 'whsec_123',
        NEXT_PUBLIC_APP_URL: 'https://kidscoding.example.com',
        NEXT_PUBLIC_SCRATCH_GUI_URL: 'https://gui.example.com/standalone.html',
        SCRATCH_CREATE_GUI_URL: 'https://gui.example.com/standalone.html',
        NEXT_PUBLIC_DANCE_SHOW_STARTER_URL:
          'https://gui.example.com/dance-show-starter.sb3',
        PAYMENT_PROVIDER_DEFAULT: 'stripe',
        AI_PROVIDER_MODE: 'openai_compatible',
        AI_PROVIDER_PRIMARY_NAME: 'OpenAI',
        AI_PROVIDER_PRIMARY_BASE_URL: 'https://api.openai.com/v1',
        AI_PROVIDER_PRIMARY_API_KEY: 'sk-primary',
        AI_PROVIDER_PRIMARY_MODELS: 'gpt-5-mini',
        AI_PROVIDER_SECONDARY_NAME: 'Local Ollama',
      },
    })

    expect(report.summary.failCount).toBe(1)
    expect(report.groups.find((group) => group.id === 'ai-secondary')?.status).toBe(
      'FAIL',
    )
  })

  it('warns in development when stripe is missing', () => {
    const report = createEnvCheckReport({
      mode: 'development',
      env: {
        PAYMENT_PROVIDER_DEFAULT: 'aggregated_cn',
        AI_PROVIDER_MODE: 'openai_compatible',
        AI_PROVIDER_PRIMARY_NAME: 'OpenAI',
        AI_PROVIDER_PRIMARY_BASE_URL: 'https://api.openai.com/v1',
        AI_PROVIDER_PRIMARY_API_KEY: 'sk-primary',
        AI_PROVIDER_PRIMARY_MODELS: 'gpt-5-mini',
      },
    })

    expect(report.groups.find((group) => group.id === 'stripe')?.status).toBe(
      'WARN',
    )
    expect(report.groups.find((group) => group.id === 'cn-payment')?.status).toBe(
      'WARN',
    )
  })

  it('fails in production when no AI provider slot is fully configured', () => {
    const report = createEnvCheckReport({
      mode: 'production',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb-publishable',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service',
        STRIPE_SECRET_KEY: 'sk_test_123',
        STRIPE_WEBHOOK_SECRET: 'whsec_123',
        NEXT_PUBLIC_APP_URL: 'https://kidscoding.example.com',
        AI_PROVIDER_MODE: 'openai_compatible',
      },
    })

    expect(report.summary.failCount).toBeGreaterThan(0)
    expect(report.groups.find((group) => group.id === 'ai-default')?.status).toBe(
      'FAIL',
    )
  })

  it('fails in production when aggregated_cn is the default without provider credentials', () => {
    const report = createEnvCheckReport({
      mode: 'production',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb-publishable',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service',
        STRIPE_SECRET_KEY: 'sk_test_123',
        STRIPE_WEBHOOK_SECRET: 'whsec_123',
        NEXT_PUBLIC_APP_URL: 'https://kidscoding.example.com',
        PAYMENT_PROVIDER_DEFAULT: 'aggregated_cn',
        AI_PROVIDER_MODE: 'openai_compatible',
        AI_PROVIDER_PRIMARY_NAME: 'OpenAI',
        AI_PROVIDER_PRIMARY_BASE_URL: 'https://api.openai.com/v1',
        AI_PROVIDER_PRIMARY_API_KEY: 'sk-primary',
        AI_PROVIDER_PRIMARY_MODELS: 'gpt-5-mini',
      },
    })

    expect(report.groups.find((group) => group.id === 'cn-payment')?.status).toBe(
      'FAIL',
    )
  })

  it('fails in production when aggregated_cn is configured without signing secrets', () => {
    const report = createEnvCheckReport({
      mode: 'production',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb-publishable',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service',
        STRIPE_SECRET_KEY: 'sk_test_123',
        STRIPE_WEBHOOK_SECRET: 'whsec_123',
        NEXT_PUBLIC_APP_URL: 'https://kidscoding.example.com',
        PAYMENT_PROVIDER_DEFAULT: 'aggregated_cn',
        CN_PAYMENT_PROVIDER_BASE_URL: 'https://payments.example.com',
        CN_PAYMENT_PROVIDER_APP_ID: 'demo-app-id',
        CN_PAYMENT_PROVIDER_APP_SECRET: '',
        CN_PAYMENT_PROVIDER_WEBHOOK_SECRET: '',
        AI_PROVIDER_MODE: 'openai_compatible',
        AI_PROVIDER_PRIMARY_NAME: 'OpenAI',
        AI_PROVIDER_PRIMARY_BASE_URL: 'https://api.openai.com/v1',
        AI_PROVIDER_PRIMARY_API_KEY: 'sk-primary',
        AI_PROVIDER_PRIMARY_MODELS: 'gpt-5-mini',
      },
    })

    const cnPaymentGroup = report.groups.find((group) => group.id === 'cn-payment')

    expect(cnPaymentGroup?.status).toBe('FAIL')
    expect(
      cnPaymentGroup?.items.find(
        (item) => item.field === 'CN_PAYMENT_PROVIDER_APP_SECRET',
      )?.status,
    ).toBe('FAIL')
    expect(
      cnPaymentGroup?.items.find(
        (item) => item.field === 'CN_PAYMENT_PROVIDER_WEBHOOK_SECRET',
      )?.status,
    ).toBe('FAIL')
  })

  it('fails the scratch-gui group in production when the dance-show starter URL is missing', () => {
    const report = createEnvCheckReport({
      mode: 'production',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb-publishable',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service',
        NEXT_PUBLIC_APP_URL: 'https://kidscoding.example.com',
        NEXT_PUBLIC_SCRATCH_GUI_URL: 'https://gui.example.com/standalone.html',
      },
    })

    const guiGroup = report.groups.find((group) => group.id === 'scratch-gui')
    expect(guiGroup?.status).toBe('FAIL')
    expect(
      guiGroup?.items.find(
        (item) => item.field === 'NEXT_PUBLIC_DANCE_SHOW_STARTER_URL',
      )?.status,
    ).toBe('FAIL')
    expect(
      guiGroup?.items.find(
        (item) => item.field === 'NEXT_PUBLIC_SCRATCH_GUI_URL',
      )?.status,
    ).toBe('OK')
  })

  it('passes the scratch-gui group when the dance-show starter URL is a valid https URL', () => {
    const report = createEnvCheckReport({
      mode: 'production',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb-publishable',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service',
        NEXT_PUBLIC_APP_URL: 'https://kidscoding.example.com',
        NEXT_PUBLIC_SCRATCH_GUI_URL: 'https://gui.example.com/standalone.html',
        SCRATCH_CREATE_GUI_URL: 'https://gui.example.com/standalone.html',
        NEXT_PUBLIC_DANCE_SHOW_STARTER_URL:
          'https://gui.example.com/dance-show-starter.sb3',
      },
    })

    const guiGroup = report.groups.find((group) => group.id === 'scratch-gui')
    expect(guiGroup?.status).toBe('OK')
    expect(
      guiGroup?.items.find(
        (item) => item.field === 'NEXT_PUBLIC_DANCE_SHOW_STARTER_URL',
      )?.status,
    ).toBe('OK')
    expect(
      guiGroup?.items.find((item) => item.field === 'SCRATCH_CREATE_GUI_URL')
        ?.status,
    ).toBe('OK')
  })

  it('fails the scratch-gui group in production when SCRATCH_CREATE_GUI_URL is missing', () => {
    const report = createEnvCheckReport({
      mode: 'production',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb-publishable',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service',
        NEXT_PUBLIC_APP_URL: 'https://kidscoding.example.com',
        NEXT_PUBLIC_SCRATCH_GUI_URL: 'https://gui.example.com/standalone.html',
        NEXT_PUBLIC_DANCE_SHOW_STARTER_URL:
          'https://gui.example.com/dance-show-starter.sb3',
      },
    })

    const guiGroup = report.groups.find((group) => group.id === 'scratch-gui')
    expect(guiGroup?.status).toBe('FAIL')
    expect(
      guiGroup?.items.find((item) => item.field === 'SCRATCH_CREATE_GUI_URL')
        ?.status,
    ).toBe('FAIL')
    expect(
      guiGroup?.items.find(
        (item) => item.field === 'NEXT_PUBLIC_SCRATCH_GUI_URL',
      )?.status,
    ).toBe('OK')
  })

  it('fails in production when an internal preview switch is enabled (OPS-102)', () => {
    for (const field of ['KC_UNRELEASED_COURSE_PREVIEW', 'KC_DANCE_SHOW_PREVIEW']) {
      const report = createEnvCheckReport({
        mode: 'production',
        env: { [field]: '1' },
      })
      const group = report.groups.find((g) => g.id === 'preview-gates')
      expect(group?.status).toBe('FAIL')
      expect(group?.items.find((item) => item.field === field)?.status).toBe('FAIL')
    }
  })

  it('only warns outside production and stays OK when preview switches are off', () => {
    const dev = createEnvCheckReport({
      mode: 'development',
      env: { KC_UNRELEASED_COURSE_PREVIEW: '1' },
    })
    expect(dev.groups.find((g) => g.id === 'preview-gates')?.status).toBe('WARN')

    const prod = createEnvCheckReport({
      mode: 'production',
      env: { KC_UNRELEASED_COURSE_PREVIEW: '0', KC_DANCE_SHOW_PREVIEW: '' },
    })
    expect(prod.groups.find((g) => g.id === 'preview-gates')?.status).toBe('OK')
  })
})
