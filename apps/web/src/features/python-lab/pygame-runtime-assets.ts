/** OPS-112: verified trusted same-origin static asset loader.
 * A release-approved manifest is supplied by trusted application code, NOT
 * student source, URL parameters, iframe messages, or a remotely mutable JSON
 * index. This module does not publish a manifest or runtime files.
 */
import type { PygameAssets } from './pygame-run-controller'

const ROOT = '/pygame-classroom-runtime/v1/'
const MiB = 1024 * 1024
const specs = {
  js: { name: 'static-pygame.js', max: 2 * MiB },
  wasm: { name: 'static-pygame.wasm', max: 32 * MiB },
  stdlib: { name: 'python313.zip', max: 8 * MiB },
  pygame: { name: 'pygame-pure.zip', max: 2 * MiB },
  hit: { name: 'hit.wav', max: 256 * 1024 },
  miss: { name: 'miss.wav', max: 256 * 1024 },
} as const

type Key = keyof typeof specs
type Mandatory = 'js' | 'wasm' | 'stdlib' | 'pygame'
type AssetReceipt = { bytes: number; sha256: string }
export type PygameAssetManifest = Readonly<Record<Mandatory, AssetReceipt> & Partial<Record<'hit' | 'miss', AssetReceipt>>>
const keys: readonly Key[] = ['js', 'wasm', 'stdlib', 'pygame', 'hit', 'miss']
const mandatory: readonly Mandatory[] = ['js', 'wasm', 'stdlib', 'pygame']
const SHA = /^[a-f0-9]{64}$/

function snapshotManifest(manifest: PygameAssetManifest): Array<[Key, AssetReceipt]> {
  if (!manifest || typeof manifest !== 'object' || Reflect.ownKeys(manifest).some(k => typeof k !== 'string' || !keys.includes(k as Key))) throw new Error('游戏资源清单无效。')
  const entries: Array<[Key, AssetReceipt]> = []
  for (const key of keys) {
    const value = manifest[key]
    if (!value && !mandatory.includes(key as Mandatory)) continue
    if (!value || !Number.isSafeInteger(value.bytes) || value.bytes <= 0 || value.bytes > specs[key].max || typeof value.sha256 !== 'string' || !SHA.test(value.sha256)) throw new Error('游戏资源清单无效。')
    entries.push([key, { bytes: value.bytes, sha256: value.sha256 }])
  }
  return entries
}

type LoaderDependencies = {
  fetch?: typeof fetch
  digest?: (bytes: ArrayBuffer) => Promise<ArrayBuffer>
  timeoutMs?: number
}

function copyBytes(assets: PygameAssets): PygameAssets {
  // The controller also transfers its own copies; never expose a mutable
  // shared cache buffer to any independent consumer of this loader.
  return {
    js: assets.js.slice(0), wasm: assets.wasm.slice(0), stdlib: assets.stdlib.slice(0), pygame: assets.pygame.slice(0),
    ...(assets.hit ? { hit: assets.hit.slice(0) } : {}),
    ...(assets.miss ? { miss: assets.miss.slice(0) } : {}),
  }
}

/** Stream exact bytes into a bounded buffer; do not call arrayBuffer() on an
 * unbounded response. Reject redirects, non-success, short/oversized content
 * and a digest mismatch. Every load is cancellation-aware.
 */
export function createPygameAssetLoader(manifest: PygameAssetManifest, deps: LoaderDependencies = {}): (signal: AbortSignal) => Promise<PygameAssets> {
  const receipts = snapshotManifest(manifest)
  const request = deps.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args))
  const digest = deps.digest ?? (bytes => crypto.subtle.digest('SHA-256', bytes))
  const timeoutMs = typeof deps.timeoutMs === 'number' && Number.isFinite(deps.timeoutMs) && deps.timeoutMs > 0 ? Math.min(deps.timeoutMs, 30_000) : 30_000
  let cache: PygameAssets | undefined

  async function read(key: Key, receipt: AssetReceipt, signal: AbortSignal): Promise<[Key, ArrayBuffer]> {
    const response = await request(ROOT + specs[key].name, {
      cache: 'force-cache', redirect: 'error', credentials: 'omit', signal,
    })
    if (!response.ok || response.redirected || !response.body) throw new Error('游戏资源加载失败。')
    const length = response.headers.get('content-length')
    // Fetch may transparently decompress content; content-length then describes
    // compressed bytes. Only require equality when content is not encoded.
    const encoding = response.headers.get('content-encoding')
    if (length !== null && (!encoding || encoding === 'identity') && (!/^\d+$/.test(length) || Number(length) !== receipt.bytes)) throw new Error('游戏资源大小不符。')
    const bytes = new Uint8Array(receipt.bytes)
    const reader = response.body.getReader()
    let offset = 0
    try {
      while (true) {
        signal.throwIfAborted()
        const { done, value } = await reader.read()
        if (done) break
        if (value.byteLength > bytes.byteLength - offset) throw new Error('游戏资源大小不符。')
        bytes.set(value, offset)
        offset += value.byteLength
      }
    } catch (error) {
      void reader.cancel().catch(() => undefined)
      throw error
    } finally { reader.releaseLock() }
    if (offset !== bytes.byteLength) throw new Error('游戏资源大小不符。')
    const actual = Array.from(new Uint8Array(await digest(bytes.buffer)), b => b.toString(16).padStart(2, '0')).join('')
    signal.throwIfAborted()
    if (actual !== receipt.sha256) throw new Error('游戏资源校验失败。')
    return [key, bytes.buffer]
  }

  return async (signal: AbortSignal) => {
    signal.throwIfAborted()
    if (cache) return copyBytes(cache)
    const abort = new AbortController()
    const cancel = () => abort.abort(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
    const timer = setTimeout(() => abort.abort(new Error('游戏资源加载超时。')), timeoutMs)
    try {
      const loaded = await Promise.all(receipts.map(([key, receipt]) => read(key, receipt, abort.signal)))
      abort.signal.throwIfAborted()
      const result = Object.fromEntries(loaded) as PygameAssets
      cache = result
      return copyBytes(result)
    } catch (error) {
      abort.abort()
      throw error
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
    }
  }
}
