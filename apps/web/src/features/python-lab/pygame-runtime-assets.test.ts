import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { createPygameAssetLoader, type PygameAssetManifest } from './pygame-runtime-assets'

const payload = new Uint8Array([5, 8, 13, 21])
const sha = createHash('sha256').update(payload).digest('hex')
const receipt = { bytes: payload.length, sha256: sha }
const manifest: PygameAssetManifest = { js:receipt, wasm:receipt, stdlib:receipt, pygame:receipt }
const digest = async (bytes: ArrayBuffer) => Uint8Array.from(createHash('sha256').update(new Uint8Array(bytes)).digest()).buffer
const response = (data = payload, headers?: Record<string,string>) => new Response(data.slice(), { status:200, headers })
const signal = () => new AbortController().signal

describe('verified Pygame asset loader', () => {
  it('only fetches fixed paths, no credentials or redirects, checks and caches exact bytes', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response(payload, {'content-length':'4'}))
    const loader = createPygameAssetLoader({...manifest,hit:receipt}, {fetch:fetcher,digest})
    const first = await loader(signal())
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['static-pygame.js','static-pygame.wasm','python313.zip','pygame-pure.zip','hit.wav'].map(name=>'/pygame-classroom-runtime/v1/'+name))
    expect(fetcher.mock.calls.every(([,init])=>init?.credentials==='omit'&&init?.redirect==='error')).toBe(true)
    expect(Array.from(new Uint8Array(first.js))).toEqual([5,8,13,21])
    expect(first.hit?.byteLength).toBe(4)
    expect(first.miss).toBeUndefined()
    new Uint8Array(first.wasm)[0]=0
    const second = await loader(signal())
    expect(fetcher).toHaveBeenCalledTimes(5)
    expect(new Uint8Array(second.wasm)[0]).toBe(5)
    expect(second.js).not.toBe(first.js)
  })

  it('does not cache wrong hashes, short or oversized stream, or non-success; permits recovery', async () => {
    let mode='wrong'
    const fetcher=vi.fn<typeof fetch>().mockImplementation(async () => {
      if(mode==='wrong')return response(new Uint8Array([1,2,3,4]))
      if(mode==='short')return response(new Uint8Array([1,2,3]))
      if(mode==='long')return response(new Uint8Array([1,2,3,4,5]))
      if(mode==='http')return new Response('',{status:404})
      if(mode==='length')return response(payload,{'content-length':'9'})
      return response(payload)
    })
    const loader=createPygameAssetLoader(manifest,{fetch:fetcher,digest})
    for(const m of ['wrong','short','long','http','length']){
      mode=m
      await expect(loader(signal())).rejects.toThrow()
    }
    mode='ok';expect((await loader(signal())).wasm.byteLength).toBe(4)
  })

  it('strictly validates manifest keys, hash, and sizes and snapshots its values', async () => {
    expect(()=>createPygameAssetLoader({...manifest,js:{bytes:2*1024*1024+1,sha256:sha}},{digest})).toThrow()
    expect(()=>createPygameAssetLoader({...manifest,wasm:{bytes:4,sha256:'bad'}},{digest})).toThrow()
    expect(()=>createPygameAssetLoader({...manifest,unknown:receipt} as PygameAssetManifest,{digest})).toThrow()
    expect(()=>createPygameAssetLoader({...manifest,miss:{bytes:0,sha256:sha}},{digest})).toThrow()
    const fetcher=vi.fn<typeof fetch>().mockImplementation(async()=>response())
    const other={...manifest,js:{...receipt}}
    const captured=createPygameAssetLoader(other,{digest,fetch:fetcher})
    other.js.sha256='bad'
    expect((await captured(signal())).js.byteLength).toBe(4)
  })

  it('abort and timeout do not poison a subsequent run', async () => {
    let hold=true
    const fetcher=vi.fn<typeof fetch>().mockImplementation(async (_url,init)=>{
      if(!hold)return response()
      return new Promise((_resolve,reject)=>init?.signal?.addEventListener('abort',()=>reject(Error('aborted')),{once:true}))
    })
    const loader=createPygameAssetLoader(manifest,{digest,fetch:fetcher,timeoutMs:20})
    const c=new AbortController()
    const pending=loader(c.signal);c.abort()
    await expect(pending).rejects.toThrow()
    await expect(loader(signal())).rejects.toThrow()
    const preAborted=new AbortController();preAborted.abort()
    const calls=fetcher.mock.calls.length
    await expect(loader(preAborted.signal)).rejects.toBeDefined()
    expect(fetcher).toHaveBeenCalledTimes(calls)
    hold=false;expect((await loader(signal())).stdlib.byteLength).toBe(4)
  })
})
