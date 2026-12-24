'use client'

/**
 * OPS-103: the Python classroom sandbox used to load Pyodide from the
 * jsDelivr CDN inside its opaque-origin worker (importScripts). Any
 * environment where that CDN is unreachable (proxy allowlists, offline
 * classrooms, CDN outage) made every run fail or hang before judging,
 * with no fallback. The create workspace already self-hosts the exact
 * same Pyodide 0.27.7 build under /python-create-runtime/ (copied from
 * the npm package by scripts/copy-python-create-runtime.mjs at
 * predev/prebuild), so the classroom now reuses those same-origin bytes:
 * the trusted parent page fetches them once, caches them, and transfers
 * a copy to the sandbox with each run request. The sandbox CSP then
 * denies all network access (connect-src 'none'), exactly like
 * python-create-sandbox.html. No extra package volume is added.
 */

const RUNTIME_NAMES = [
  'pyodide.js',
  'pyodide.asm.js',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
] as const

export type PythonLabRunMessage = {
  kind: 'RUN' | 'RUN_TESTS' | 'RUN_CUSTOM' | 'RUN_TEMPERATURES' | 'RUN_UNIT_CASES'
  id: number
  source: string
  tests?: unknown
  function?: string
  args?: string[]
  temperatures?: readonly number[]
  fixtures?: readonly import('./p0-u2-unit-model').UnitInputs[]
  moduleSource?: string
}

const ASSET_FETCH_TIMEOUT_MS = 30_000

let cachedAssets: Promise<Record<string, ArrayBuffer>> | null = null

async function fetchRuntimeAssets(): Promise<Record<string, ArrayBuffer>> {
  const entries = await Promise.all(
    RUNTIME_NAMES.map(async (name) => {
      let response: Response
      try {
        response = await fetch('/python-create-runtime/' + name, {
          cache: 'force-cache',
          signal: AbortSignal.timeout(ASSET_FETCH_TIMEOUT_MS),
        })
      } catch {
        throw new Error('Python 引擎文件加载失败或超时。请检查网络后重试。')
      }
      if (!response.ok) {
        throw new Error('Python 引擎文件加载失败。请检查网络后重试。')
      }
      return [name, await response.arrayBuffer()] as const
    }),
  )
  return Object.fromEntries(entries)
}

function loadRuntimeAssets(): Promise<Record<string, ArrayBuffer>> {
  cachedAssets ??= fetchRuntimeAssets().catch((error: unknown) => {
    // A failed load must not poison later retries.
    cachedAssets = null
    throw error
  })
  return cachedAssets
}

/**
 * Send one run request to the python-lab sandbox iframe, attaching a
 * transferable copy of the self-hosted Pyodide bytes. Rejects with a
 * learner-readable message if the engine files cannot be loaded, so
 * callers can surface the failure instead of hanging silently.
 */
export async function sendPythonLabRun(
  target: Window,
  message: PythonLabRunMessage,
  signal?: AbortSignal,
): Promise<void> {
  const assets = await loadRuntimeAssets()
  signal?.throwIfAborted()
  const copies = Object.fromEntries(
    Object.entries(assets).map(([name, bytes]) => [name, bytes.slice(0)]),
  )
  target.postMessage({ ...message, assets: copies }, '*', Object.values(copies))
}
