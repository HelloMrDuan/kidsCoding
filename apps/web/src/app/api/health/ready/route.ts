import { NextResponse } from 'next/server'

import {
  checkDbReadiness,
  LATEST_REQUIRED_MIGRATION,
  type ReadinessProbeClient,
} from '@/lib/db-readiness'
import { hasServiceRoleEnv } from '@/lib/env'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * OPS-105 readiness probe (deep check), separate from /api/health
 * liveness which deliberately touches no dependency.
 *
 * Fail-closed: unconfigured service role, a missing required
 * table/column, or any probe error returns 503 `not-ready` naming the
 * failing tables, so a deploy gate can stop instead of shipping a web
 * build whose DB migrations were never applied (OPS-104 D1). Only
 * table names and PostgREST error codes are reported — no row data,
 * no credentials. Migration-version history is verified pre-deploy by
 * scripts/check-db-readiness.mjs (not exposed via PostgREST).
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HEADERS = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  const requiredMigration = `${LATEST_REQUIRED_MIGRATION.version}_${LATEST_REQUIRED_MIGRATION.name}`
  if (!hasServiceRoleEnv()) {
    return NextResponse.json(
      { status: 'not-ready', error: 'db-not-configured', requiredMigration },
      { status: 503, headers: HEADERS },
    )
  }
  let result
  try {
    result = await checkDbReadiness(
      createAdminClient() as unknown as ReadinessProbeClient,
    )
  } catch {
    return NextResponse.json(
      { status: 'not-ready', error: 'db-probe-failed', requiredMigration },
      { status: 503, headers: HEADERS },
    )
  }
  if (!result.ready) {
    return NextResponse.json(
      {
        status: 'not-ready',
        error: 'db-schema-missing',
        requiredMigration,
        tablesChecked: result.tablesChecked,
        failures: result.failures,
      },
      { status: 503, headers: HEADERS },
    )
  }
  return NextResponse.json(
    {
      status: 'ready',
      requiredMigration,
      tablesChecked: result.tablesChecked,
    },
    { status: 200, headers: HEADERS },
  )
}
