import { describe, expect, it } from 'vitest'

import { checkSameOrigin, trustedPublicOrigin } from './same-origin'

// OPS-105: behind the tunnel/proxy the internal request host is
// 0.0.0.0:3000 while browsers send the public Origin. The trusted
// origin comes only from server config (NEXT_PUBLIC_APP_URL).
const PUBLIC = 'https://3000-example.instabox.tech'
const ENV = { NEXT_PUBLIC_APP_URL: PUBLIC, NODE_ENV: 'production' }

function req(headers: Record<string, string> = {}, url = 'http://0.0.0.0:3000/api/guardian-consent') {
  return new Request(url, { method: 'POST', headers })
}

describe('checkSameOrigin (OPS-105)', () => {
  it('accepts the configured public origin behind the proxy', () => {
    expect(checkSameOrigin(req({ Origin: PUBLIC }), ENV)).toBeNull()
    expect(
      checkSameOrigin(req({ Origin: PUBLIC, 'Sec-Fetch-Site': 'same-origin' }), ENV),
    ).toBeNull()
  })

  it('rejects a malicious origin even with forged forwarding headers', () => {
    expect(
      checkSameOrigin(
        req({
          Origin: 'https://evil.invalid',
          Host: '3000-example.instabox.tech',
          'X-Forwarded-Host': '3000-example.instabox.tech',
          'X-Forwarded-Proto': 'https',
        }),
        ENV,
      ),
    ).toBe('cross-origin-request')
    // Forged headers claiming the public host do not rescue an origin
    // that merely resembles it.
    expect(
      checkSameOrigin(
        req({
          Origin: 'https://3000-example.instabox.tech.evil.invalid',
          'X-Forwarded-Host': '3000-example.instabox.tech',
        }),
        ENV,
      ),
    ).toBe('cross-origin-request')
  })

  it('strictly matches protocol, host and port', () => {
    expect(checkSameOrigin(req({ Origin: 'http://3000-example.instabox.tech' }), ENV)).toBe(
      'cross-origin-request',
    )
    expect(
      checkSameOrigin(req({ Origin: 'https://3000-example.instabox.tech:8443' }), ENV),
    ).toBe('cross-origin-request')
    // Explicit default port normalises to the same origin.
    expect(
      checkSameOrigin(req({ Origin: 'https://3000-example.instabox.tech:443' }), ENV),
    ).toBeNull()
    // The internal host is never trusted when a public origin is set.
    expect(checkSameOrigin(req({ Origin: 'http://0.0.0.0:3000' }), ENV)).toBe(
      'cross-origin-request',
    )
  })

  it('rejects cross-site fetch metadata regardless of origin', () => {
    expect(
      checkSameOrigin(req({ Origin: PUBLIC, 'Sec-Fetch-Site': 'cross-site' }), ENV),
    ).toBe('cross-site-request')
  })

  it('rejects malformed, opaque and non-http origins', () => {
    for (const origin of ['null', 'not a url', 'ftp://3000-example.instabox.tech', `${PUBLIC}/path`]) {
      expect(checkSameOrigin(req({ Origin: origin }), ENV)).toBe('cross-origin-request')
    }
  })

  it('allows a missing Origin through to authentication (legacy)', () => {
    expect(checkSameOrigin(req(), ENV)).toBeNull()
  })

  it('fails closed in production when the public origin is not configured', () => {
    expect(
      checkSameOrigin(req({ Origin: PUBLIC }), { NODE_ENV: 'production' }),
    ).toBe('cross-origin-request')
    expect(
      checkSameOrigin(req({ Origin: PUBLIC }), {
        NODE_ENV: 'production',
        NEXT_PUBLIC_APP_URL: 'not a url',
      }),
    ).toBe('cross-origin-request')
  })

  it('falls back to the request origin outside production (local dev)', () => {
    const local = { NODE_ENV: 'development' }
    expect(
      checkSameOrigin(req({ Origin: 'http://localhost:3000' }, 'http://localhost:3000/api/x'), local),
    ).toBeNull()
    expect(
      checkSameOrigin(req({ Origin: 'https://evil.invalid' }, 'http://localhost:3000/api/x'), local),
    ).toBe('cross-origin-request')
  })

  it('trustedPublicOrigin normalises and rejects bad config', () => {
    expect(trustedPublicOrigin({ NEXT_PUBLIC_APP_URL: `${PUBLIC}/some/path` })).toBe(PUBLIC)
    expect(trustedPublicOrigin({ NEXT_PUBLIC_APP_URL: 'ftp://x.invalid' })).toBeNull()
    expect(trustedPublicOrigin({ NEXT_PUBLIC_APP_URL: 'https://user:pass@x.invalid' })).toBeNull()
    expect(trustedPublicOrigin({})).toBeNull()
  })
})
