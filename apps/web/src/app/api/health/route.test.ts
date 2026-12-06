import { afterEach, describe, expect, it } from 'vitest'

import { GET } from './route'

// GET /api/health（SYS-125）：liveness 仍只返回 200，另附部署来源 SHA。
// GIT_SHA 由 Dockerfile.web 的构建参数写入运行环境；未设时为 'unknown'。
describe('GET /api/health (SYS-125)', () => {
  const prev = process.env.GIT_SHA
  afterEach(() => {
    if (prev === undefined) delete process.env.GIT_SHA
    else process.env.GIT_SHA = prev
  })

  it('returns status ok and sha unknown without GIT_SHA', async () => {
    delete process.env.GIT_SHA
    const response = await GET()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', sha: 'unknown' })
  })

  it('returns the deployed GIT_SHA when set', async () => {
    process.env.GIT_SHA = 'abc1234def5678abc1234def5678abc1234def56'
    const response = await GET()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'ok',
      sha: 'abc1234def5678abc1234def5678abc1234def56',
    })
  })
})
