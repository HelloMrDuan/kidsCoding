/**
 * OPS-105: same-origin (CSRF) check for authenticated mutation routes
 * behind a reverse proxy / tunnel.
 *
 * The internal request URL seen by Next.js carries the container's own
 * host (e.g. `http://0.0.0.0:3000`), so comparing the browser `Origin`
 * against `new URL(request.url).origin` rejects every real browser POST
 * that arrives through the public domain (OPS-104 defect D2).
 *
 * Trust rules:
 * - The only trusted public origin is the server-configured
 *   `NEXT_PUBLIC_APP_URL` (build-time inlined, also set as a runtime env
 *   in deploy/Dockerfile.web). When configured, the `Origin` header must
 *   match it exactly: same protocol, host and port (URL-normalised, so
 *   default ports compare equal). No wildcards, no suffix matching.
 * - Client-supplied `Host`, `X-Forwarded-Host` and `X-Forwarded-Proto`
 *   are NEVER consulted: an attacker who can set those headers must not
 *   be able to talk the check into trusting their origin.
 * - `Sec-Fetch-Site: cross-site` is rejected outright (unchanged).
 * - A missing `Origin` header is allowed through to authentication
 *   (unchanged legacy behaviour): browsers always send `Origin` on
 *   POST/PUT/DELETE fetches and form posts, so absence means a
 *   non-browser client, which still needs a valid session. A present
 *   but unparseable/`null` Origin is rejected.
 * - Fail closed in production: if `NEXT_PUBLIC_APP_URL` is missing or
 *   invalid while `NODE_ENV=production`, origin-bearing mutations are
 *   rejected instead of falling back to the untrusted internal host.
 *   Outside production (local dev, tests) the fallback is the request
 *   URL origin, preserving the previous behaviour.
 */

export type SameOriginRejection = 'cross-site-request' | 'cross-origin-request'

type EnvLike = Record<string, string | undefined>

/** Normalised trusted public origin from server config, or null. */
export function trustedPublicOrigin(
  env: EnvLike = process.env,
): string | null {
  const raw = (env.NEXT_PUBLIC_APP_URL ?? '').trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (parsed.username || parsed.password) return null
    return parsed.origin
  } catch {
    return null
  }
}

/**
 * Returns a rejection error code when the request must be refused as
 * cross-site/cross-origin, or null when it may proceed to auth checks.
 */
export function checkSameOrigin(
  request: Request,
  env: EnvLike = process.env,
): SameOriginRejection | null {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return 'cross-site-request'
  }
  const origin = request.headers.get('origin')
  if (!origin) return null

  let originUrl: URL
  try {
    originUrl = new URL(origin)
  } catch {
    return 'cross-origin-request'
  }
  if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
    return 'cross-origin-request'
  }
  // An Origin header is exactly scheme://host[:port]; anything carrying
  // credentials, a path or a query is not a browser Origin.
  if (
    originUrl.username ||
    originUrl.password ||
    (originUrl.pathname !== '/' && originUrl.pathname !== '') ||
    originUrl.search ||
    originUrl.hash
  ) {
    return 'cross-origin-request'
  }

  const trusted = trustedPublicOrigin(env)
  if (trusted) {
    return originUrl.origin === trusted ? null : 'cross-origin-request'
  }
  if ((env.NODE_ENV ?? '').trim() === 'production') {
    // Public origin not configured: refuse rather than trust the
    // internal/proxied host. Fix NEXT_PUBLIC_APP_URL and redeploy.
    return 'cross-origin-request'
  }
  let requestOrigin: string
  try {
    requestOrigin = new URL(request.url).origin
  } catch {
    return 'cross-origin-request'
  }
  return originUrl.origin === requestOrigin ? null : 'cross-origin-request'
}
