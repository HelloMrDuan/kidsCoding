import type { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/proxy'

/**
 * Next 16 proxy (the former middleware). Besides refreshing the Supabase
 * session it mints the R4 guest cookie on first document visit — see
 * `updateSession`. The matcher is narrowed to page routes: API routes,
 * Next internals and static assets never mint a guest identity (the guest
 * snapshot API keeps its own minting for its POST).
 */
export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|json|woff|woff2)$).*)',
  ],
}
