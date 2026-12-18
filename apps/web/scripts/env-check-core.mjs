function isValidUrl(value) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function statusForMissing(mode) {
  return mode === 'production' ? 'FAIL' : 'WARN'
}

function buildFieldResult({ field, value, mode, hint, validator }) {
  if (!value) {
    return {
      field,
      status: statusForMissing(mode),
      impact: hint,
      fix: `Set ${field} in .env.local`,
    }
  }

  if (validator && !validator(value)) {
    return {
      field,
      status: 'FAIL',
      impact: hint,
      fix: `Provide a valid value for ${field}`,
    }
  }

  return {
    field,
    status: 'OK',
    impact: hint,
    fix: '',
  }
}

function summarizeGroup(items) {
  if (items.some((item) => item.status === 'FAIL')) {
    return 'FAIL'
  }

  if (items.some((item) => item.status === 'WARN')) {
    return 'WARN'
  }

  return 'OK'
}

function parseModelList(value) {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function buildAiSlotGroup({ env, mode, slot, label }) {
  const prefix = `AI_PROVIDER_${slot.toUpperCase()}`
  const values = {
    name: env[`${prefix}_NAME`],
    baseUrl: env[`${prefix}_BASE_URL`],
    apiKey: env[`${prefix}_API_KEY`],
    models: env[`${prefix}_MODELS`],
  }

  const presentCount = Object.values(values).filter(Boolean).length

  if (presentCount === 0) {
    return {
      id: `ai-${slot}`,
      label,
      status: 'WARN',
      items: [],
      isConfigured: false,
    }
  }

  const items = [
    buildFieldResult({
      field: `${prefix}_NAME`,
      value: values.name,
      mode,
      hint: `${label} provider name is shown in admin`,
    }),
    buildFieldResult({
      field: `${prefix}_BASE_URL`,
      value: values.baseUrl,
      mode,
      hint: `${label} cannot be used for AI generation`,
      validator: isValidUrl,
    }),
    buildFieldResult({
      field: `${prefix}_API_KEY`,
      value: values.apiKey,
      mode,
      hint: `${label} cannot authenticate AI requests`,
    }),
    buildFieldResult({
      field: `${prefix}_MODELS`,
      value: values.models,
      mode,
      hint: `${label} cannot offer any models in admin`,
      validator: (value) => parseModelList(value).length > 0,
    }),
  ]

  return {
    id: `ai-${slot}`,
    label,
    status: summarizeGroup(items),
    items,
    isConfigured: items.every((item) => item.status === 'OK'),
  }
}

function buildCnPaymentGroup({ env, mode }) {
  const items = [
    buildFieldResult({
      field: 'PAYMENT_PROVIDER_DEFAULT',
      value: env.PAYMENT_PROVIDER_DEFAULT,
      mode,
      hint: 'Checkout cannot resolve the default payment provider',
      validator: (value) => value === 'aggregated_cn' || value === 'stripe',
    }),
  ]

  const isAggregatedDefault =
    (env.PAYMENT_PROVIDER_DEFAULT ?? 'aggregated_cn') === 'aggregated_cn'

  if (isAggregatedDefault) {
    items.push(
      buildFieldResult({
        field: 'CN_PAYMENT_PROVIDER_BASE_URL',
        value: env.CN_PAYMENT_PROVIDER_BASE_URL,
        mode,
        hint: 'LianLian WECHAT_NATIVE requests cannot be sent',
        validator: isValidUrl,
      }),
      buildFieldResult({
        field: 'CN_PAYMENT_PROVIDER_APP_ID',
        value: env.CN_PAYMENT_PROVIDER_APP_ID,
        mode,
        hint: 'LianLian merchant application identity is missing',
      }),
      buildFieldResult({
        field: 'CN_PAYMENT_PROVIDER_APP_SECRET',
        value: env.CN_PAYMENT_PROVIDER_APP_SECRET,
        mode,
        hint: 'LianLian create order and query requests cannot be authenticated',
      }),
      buildFieldResult({
        field: 'CN_PAYMENT_PROVIDER_WEBHOOK_SECRET',
        value: env.CN_PAYMENT_PROVIDER_WEBHOOK_SECRET,
        mode,
        hint: 'LianLian webhook signatures cannot be verified',
      }),
    )
  }

  return {
    id: 'cn-payment',
    label: 'CN PAYMENT',
    items,
  }
}

export function createEnvCheckReport({ env, mode }) {
  const aiPrimary = buildAiSlotGroup({
    env,
    mode,
    slot: 'primary',
    label: 'AI PROVIDER PRIMARY',
  })
  const aiSecondary = buildAiSlotGroup({
    env,
    mode,
    slot: 'secondary',
    label: 'AI PROVIDER SECONDARY',
  })

  const aiModeStatus =
    env.AI_PROVIDER_MODE === 'openai_compatible'
      ? 'OK'
      : env.AI_PROVIDER_MODE
        ? 'FAIL'
        : statusForMissing(mode)

  const hasConfiguredAiSlot = aiPrimary.isConfigured || aiSecondary.isConfigured

  const groups = [
    {
      id: 'supabase',
      label: 'SUPABASE',
      items: [
        buildFieldResult({
          field: 'NEXT_PUBLIC_SUPABASE_URL',
          value: env.NEXT_PUBLIC_SUPABASE_URL,
          mode,
          hint: 'Supabase browser and server flows will not work',
          validator: isValidUrl,
        }),
        buildFieldResult({
          field: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
          value: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
          mode,
          hint: 'Browser auth and learner progress sync will be unavailable',
        }),
        buildFieldResult({
          field: 'SUPABASE_SERVICE_ROLE_KEY',
          value: env.SUPABASE_SERVICE_ROLE_KEY,
          mode,
          hint: 'Admin publishing and AI draft persistence will be unavailable',
        }),
      ],
    },
    {
      id: 'stripe',
      label: 'STRIPE',
      items: [
        buildFieldResult({
          field: 'STRIPE_SECRET_KEY',
          value: env.STRIPE_SECRET_KEY,
          mode,
          hint: 'Paid course checkout cannot be created',
          validator: (value) => value.startsWith('sk_'),
        }),
        buildFieldResult({
          field: 'STRIPE_WEBHOOK_SECRET',
          value: env.STRIPE_WEBHOOK_SECRET,
          mode,
          hint: 'Paid entitlements cannot be confirmed from webhooks',
          validator: (value) => value.startsWith('whsec_'),
        }),
      ],
    },
    buildCnPaymentGroup({ env, mode }),
    aiPrimary,
    aiSecondary,
    {
      id: 'ai-default',
      label: 'AI DEFAULT SELECTION',
      status:
        aiModeStatus === 'FAIL' || (mode === 'production' && !hasConfiguredAiSlot)
          ? 'FAIL'
          : aiModeStatus === 'WARN' || !hasConfiguredAiSlot
            ? 'WARN'
            : 'OK',
      items: [
        {
          field: 'AI_PROVIDER_MODE',
          status: aiModeStatus,
          impact: 'AI draft generation requires OpenAI-compatible mode',
          fix: 'Set AI_PROVIDER_MODE=openai_compatible',
        },
        {
          field: 'AI_PROVIDER_AVAILABLE_SLOT',
          status:
            mode === 'production'
              ? hasConfiguredAiSlot
                ? 'OK'
                : 'FAIL'
              : hasConfiguredAiSlot
                ? 'OK'
                : 'WARN',
          impact: 'Admin cannot choose a default AI provider without one complete slot',
          fix: 'Configure at least one complete AI provider slot',
        },
      ],
    },
    {
      id: 'app-url',
      label: 'APP URL',
      items: [
        buildFieldResult({
          field: 'NEXT_PUBLIC_APP_URL',
          value: env.NEXT_PUBLIC_APP_URL,
          mode,
          hint: 'Webhook redirects and absolute links may break',
          validator: isValidUrl,
        }),
      ],
    },
    {
      // OPS-102: internal preview switches must never reach production; a
      // stray =1 would silently open unreleased courses / the dance show.
      id: 'preview-gates',
      label: 'PREVIEW GATES',
      items: [
        ['KC_UNRELEASED_COURSE_PREVIEW', 'Unreleased courses (e.g. G2-U2-L02) would open to everyone'],
        ['KC_DANCE_SHOW_PREVIEW', 'The unreleased dance-show sample would open to everyone'],
      ].map(([field, hint]) => ({
        field,
        status:
          env[field] === '1'
            ? mode === 'production'
              ? 'FAIL'
              : 'WARN'
            : 'OK',
        impact: hint,
        fix:
          env[field] === '1'
            ? `Unset ${field} outside CI/local preview environments`
            : '',
      })),
    },
    {
      id: 'scratch-gui',
      label: 'SCRATCH GUI',
      items: [
        buildFieldResult({
          field: 'NEXT_PUBLIC_SCRATCH_GUI_URL',
          value: env.NEXT_PUBLIC_SCRATCH_GUI_URL,
          mode,
          hint: 'Dance-show iframe falls back to localhost:8601 without a real GUI URL',
          validator: isValidUrl,
        }),
        buildFieldResult({
          field: 'SCRATCH_CREATE_GUI_URL',
          value: env.SCRATCH_CREATE_GUI_URL,
          mode,
          hint: 'G2-U4 lesson pages and the creation center show "not configured" without a GUI URL',
          validator: isValidUrl,
        }),
        buildFieldResult({
          field: 'NEXT_PUBLIC_DANCE_SHOW_STARTER_URL',
          value: env.NEXT_PUBLIC_DANCE_SHOW_STARTER_URL,
          mode,
          hint: 'Dance-show "加载初始作品" shows "not configured" without a starter .sb3 URL',
          validator: isValidUrl,
        }),
      ],
    },
  ].map((group) => ({
    ...group,
    status: group.status ?? summarizeGroup(group.items),
  }))

  const summary = groups.reduce(
    (acc, group) => {
      if (group.status === 'FAIL') {
        acc.failCount += 1
      }

      if (group.status === 'WARN') {
        acc.warnCount += 1
      }

      return acc
    },
    { failCount: 0, warnCount: 0 },
  )

  return {
    mode,
    groups,
    summary,
  }
}

export function printEnvCheckReport(report) {
  for (const group of report.groups) {
    console.log(`[${group.status}] ${group.label}`)

    for (const item of group.items) {
      console.log(`  - ${item.field}: ${item.status}`)
      console.log(`    impact: ${item.impact}`)

      if (item.fix) {
        console.log(`    fix: ${item.fix}`)
      }
    }
  }

  if (report.summary.failCount > 0) {
    console.log(`FAILED: ${report.summary.failCount} group(s) block startup`)
    return
  }

  console.log(`OK: ${report.summary.warnCount} warning group(s)`)
}
