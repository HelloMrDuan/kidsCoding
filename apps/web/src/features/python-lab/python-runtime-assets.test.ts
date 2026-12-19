import { afterEach, describe, expect, it, vi } from 'vitest'

// OPS-103: classroom Pyodide must come from the self-hosted
// /python-create-runtime/ bytes, never from a CDN inside the sandbox.
describe('sendPythonLabRun', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('fetches the five self-hosted runtime files and transfers copies', async () => {
    const fetched: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      fetched.push(url)
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }
    })
    const { sendPythonLabRun } = await import('./python-runtime-assets')
    const postMessage = vi.fn()
    await sendPythonLabRun({ postMessage } as unknown as Window, {
      kind: 'RUN',
      id: 1,
      source: 'print("你好，编程世界")',
    })
    expect(fetched.sort()).toEqual([
      '/python-create-runtime/pyodide-lock.json',
      '/python-create-runtime/pyodide.asm.js',
      '/python-create-runtime/pyodide.asm.wasm',
      '/python-create-runtime/pyodide.js',
      '/python-create-runtime/python_stdlib.zip',
    ])
    expect(postMessage).toHaveBeenCalledTimes(1)
    const [message, origin, transfer] = postMessage.mock.calls[0]
    expect(origin).toBe('*')
    expect(message.kind).toBe('RUN')
    expect(Object.keys(message.assets).sort()).toEqual([
      'pyodide-lock.json',
      'pyodide.asm.js',
      'pyodide.asm.wasm',
      'pyodide.js',
      'python_stdlib.zip',
    ])
    expect(transfer).toHaveLength(5)
    expect(transfer.every((bytes: ArrayBuffer) => bytes instanceof ArrayBuffer)).toBe(true)
  })

  it('rejects with a clear message when engine files cannot load, then allows retry', async () => {
    let fail = true
    vi.stubGlobal('fetch', async () => {
      if (fail) throw new Error('network down')
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(4) }
    })
    const { sendPythonLabRun } = await import('./python-runtime-assets')
    const target = { postMessage: vi.fn() } as unknown as Window
    await expect(
      sendPythonLabRun(target, { kind: 'RUN', id: 1, source: 'print(1)' }),
    ).rejects.toThrow('Python 引擎文件加载失败或超时')
    fail = false
    await expect(
      sendPythonLabRun(target, { kind: 'RUN', id: 2, source: 'print(1)' }),
    ).resolves.toBeUndefined()
  })

  it('rejects when a runtime file returns a non-OK status', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404 }))
    const { sendPythonLabRun } = await import('./python-runtime-assets')
    await expect(
      sendPythonLabRun({ postMessage: vi.fn() } as unknown as Window, {
        kind: 'RUN',
        id: 1,
        source: 'print(1)',
      }),
    ).rejects.toThrow('Python 引擎文件加载失败')
  })
})
