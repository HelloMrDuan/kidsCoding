import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useWorkspaceSession } from './use-workspace-session'

/**
 * OPS-068（P0-2）：G3 练习页访客 owner 是 `guest:<kc_guest_id>`（draft-identity），
 * 而默认校验端点 /create/session 只返回 `guest`（create-owner），焦点一切换就
 * 把编辑器误锁，且锁后无任何恢复路径。回归：校验端点须与 owner 来源一致。
 */
describe('useWorkspaceSession', () => {
  function mockSession(owner: string | null, ok = true) {
    return vi.fn().mockResolvedValue({
      ok,
      json: async () => ({ owner }),
    } as unknown as Response)
  }

  beforeEach(() => {
    vi.stubGlobal('fetch', mockSession('guest'))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function renderSession(owner: string, sessionUrl?: string) {
    return renderHook(() => useWorkspaceSession(owner, false, sessionUrl))
  }

  async function focus() {
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
  }

  it('挂载时不校验（懒校验行为保持不变）', () => {
    renderSession('guest')
    expect(vi.mocked(fetch)).not.toHaveBeenCalled()
  })

  it('默认端点下访客 guest:<id> 与返回的 guest 不一致，焦点切换后误锁（复现 P0-2）', async () => {
    const { result } = renderSession('guest:abc-123')
    expect(result.current.locked).toBe(false)
    await focus()
    expect(vi.mocked(fetch)).toHaveBeenCalledWith('/create/session', { cache: 'no-store', signal: expect.any(AbortSignal) })
    expect(result.current.locked).toBe(true)
  })

  it('练习传 /api/lesson-draft-owner 且返回同一 guest:<id> 时不锁', async () => {
    vi.mocked(fetch).mockImplementation((async (input: unknown) => {
      const owner = input === '/api/lesson-draft-owner' ? 'guest:abc-123' : 'guest'
      return { ok: true, json: async () => ({ owner }) }
    }) as unknown as typeof fetch)
    const { result } = renderSession('guest:abc-123', '/api/lesson-draft-owner')
    await focus()
    expect(vi.mocked(fetch)).toHaveBeenCalledWith('/api/lesson-draft-owner', { cache: 'no-store', signal: expect.any(AbortSignal) })
    expect(result.current.locked).toBe(false)
  })

  it('已登录账号一致不锁、不一致锁', async () => {
    const same = renderSession('user:1')
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ owner: 'user:1' }) } as unknown as Response)
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(same.result.current.locked).toBe(false)
    same.unmount()

    const other = renderSession('user:1')
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ owner: 'user:2' }) } as unknown as Response)
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(other.result.current.locked).toBe(true)
  })

  it('校验接口失败时按原有 fail-closed 策略锁死', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('network'))
    const { result } = renderSession('guest')
    await focus()
    expect(result.current.locked).toBe(true)
  })

  it('锁置位后服务端再次返回一致 owner，重新核对可解锁', async () => {
    const { result } = renderSession('guest:abc-123')
    await focus()
    expect(result.current.locked).toBe(true)
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ owner: 'guest:abc-123' }),
    } as unknown as Response)
    await act(async () => {
      await result.current.revalidate()
    })
    expect(result.current.locked).toBe(false)
  })

  it('OPS-091 三态：核验中状态可见，确认同 owner 后 verifyIdentity 放行', async () => {
    let resolveFetch!: (value: Response) => void
    vi.mocked(fetch).mockImplementation((() => new Promise<Response>((resolve) => { resolveFetch = resolve })) as unknown as typeof fetch)
    const { result } = renderSession('user:1')
    expect(result.current.identityState).toEqual({ status: 'confirmed', owner: 'user:1' })
    let verdict!: Promise<boolean>
    act(() => { verdict = result.current.verifyIdentity() })
    expect(result.current.identityState.status).toBe('verifying')
    await act(async () => {
      resolveFetch({ ok: true, json: async () => ({ owner: 'user:1' }) } as unknown as Response)
      await verdict
    })
    await expect(verdict).resolves.toBe(true)
    expect(result.current.identityState).toEqual({ status: 'confirmed', owner: 'user:1' })
    expect(result.current.locked).toBe(false)
  })

  // #656 7a4ead44 竞态负例复用（公共机制吸收新鲜核验语义）：
  // 保存前发出的在途核验返回同一 owner，也不能作为保存后发布依据。
  it('新鲜核验：保存前在途核验返回同一 owner 不放行，保存后新鲜核验失效拒绝', async () => {
    const resolvers: Array<(value: Response) => void> = []
    vi.mocked(fetch).mockImplementation((() => new Promise<Response>((resolve) => { resolvers.push(resolve) })) as unknown as typeof fetch)
    const { result } = renderSession('guest:a')
    // A focus verification is issued before the save and stays pending.
    act(() => { window.dispatchEvent(new Event('focus')) })
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1)
    // The post-save publish gate must issue its OWN fresh request,
    // not join the pre-save in-flight one.
    let verdict!: Promise<boolean>
    act(() => { verdict = result.current.verifyIdentity() })
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2)
    // The pre-save request now returns the same owner: stale, no publish.
    await act(async () => {
      resolvers[0]({ ok: true, json: async () => ({ owner: 'guest:a' }) } as unknown as Response)
    })
    expect(result.current.identityState.status).toBe('verifying')
    // The fresh post-save verification finds the identity changed.
    await act(async () => {
      resolvers[1]({ ok: true, json: async () => ({ owner: 'user:b' }) } as unknown as Response)
      await verdict
    })
    await expect(verdict).resolves.toBe(false)
    expect(result.current.identityState).toEqual({ status: 'invalid', owner: 'guest:a' })
    expect(result.current.locked).toBe(true)
  })

  it('新鲜核验：无 focus 切换时保存后核验仍新鲜发起并拒绝失效身份', async () => {
    const resolvers: Array<(value: Response) => void> = []
    vi.mocked(fetch).mockImplementation((() => new Promise<Response>((resolve) => { resolvers.push(resolve) })) as unknown as typeof fetch)
    const { result } = renderSession('guest:a')
    let first!: Promise<boolean>
    act(() => { first = result.current.verifyIdentity() })
    let second!: Promise<boolean>
    act(() => { second = result.current.verifyIdentity() })
    // Two calls, two requests: the second never joins the first.
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2)
    await act(async () => {
      resolvers[0]({ ok: true, json: async () => ({ owner: 'guest:a' }) } as unknown as Response)
      await first
    })
    // Superseded by the newer verification: stale verdict, no publish.
    await expect(first).resolves.toBe(false)
    await act(async () => {
      resolvers[1]({ ok: true, json: async () => ({ owner: 'guest:a' }) } as unknown as Response)
      await second
    })
    await expect(second).resolves.toBe(true)
    expect(result.current.identityState).toEqual({ status: 'confirmed', owner: 'guest:a' })
    expect(result.current.locked).toBe(false)
  })

  it('OPS-091 三态：核验返回失效后 verifyIdentity 拒绝并锁定', async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ owner: 'user:2' }) } as unknown as Response)
    const { result } = renderSession('user:1')
    await act(async () => {
      await expect(result.current.verifyIdentity()).resolves.toBe(false)
    })
    expect(result.current.identityState).toEqual({ status: 'invalid', owner: 'user:1' })
    expect(result.current.locked).toBe(true)
  })
})
