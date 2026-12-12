import 'fake-indexeddb/auto'
import {describe,expect,it} from 'vitest'
import {isScratchArchive,readScratchDraft,SCRATCH_DRAFT_LESSON_ID} from './scratch-local-draft'

describe('untrusted local Scratch .sb3 draft validation',()=>{
  it('accepts valid-sized ZIP signatures without calling them verified grades',()=>{
    const archive=new Uint8Array(1024)
    archive[0]=0x50;archive[1]=0x4b
    expect(isScratchArchive(archive.buffer)).toBe(true)
  })
  it('rejects malformed, empty, non-ZIP and oversized project buffers',()=>{
    expect(isScratchArchive(null)).toBe(false)
    expect(isScratchArchive(new Uint8Array(299).buffer)).toBe(false)
    expect(isScratchArchive(new Uint8Array(1024).buffer)).toBe(false)
    const huge=new Uint8Array(5_000_001)
    huge[0]=0x50;huge[1]=0x4b
    expect(isScratchArchive(huge.buffer)).toBe(false)
  })
})

describe('local draft deletion-marker read error (OPS-091 HOLD closeout)',()=>{
  it('marker read failure fails closed: legacy archive is not released',async()=>{
    const owner='guest:marker-read-b'
    const archive=new Uint8Array(1024)
    archive[0]=0x50;archive[1]=0x4b
    window.localStorage.setItem('kc-lesson-draft-owner-v1',owner)
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const open=indexedDB.open('kidscoding-scratch-local-v1',1)
      open.onupgradeneeded=()=>open.result.createObjectStore('projects')
      open.onsuccess=()=>resolve(open.result)
      open.onerror=()=>reject(open.error)
    })
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('projects','readwrite')
      tx.objectStore('projects').put({archive:archive.buffer,savedAt:'2026-01-01T00:00:00.000Z'},SCRATCH_DRAFT_LESSON_ID)
      tx.oncomplete=()=>resolve()
      tx.onerror=()=>reject(tx.error)
    })
    db.close()
    // fake-indexeddb clones ArrayBuffers into another realm, which
    // isScratchArchive's instanceof check rejects; serve the legacy
    // record from this realm so the marker path decides release.
    const original=IDBObjectStore.prototype.get
    let markerFault=false
    IDBObjectStore.prototype.get=function(key:IDBValidKey){
      if(key===SCRATCH_DRAFT_LESSON_ID){
        const request={result:{archive:archive.buffer,savedAt:'2026-01-01T00:00:00.000Z'},error:null} as unknown as IDBRequest
        queueMicrotask(()=>request.onsuccess?.(new Event('success')))
        return request
      }
      if(markerFault&&Array.isArray(key)&&String(key[1]).startsWith('deleted-v1:')){
        const request={result:undefined,error:new Error('storage fault')} as unknown as IDBRequest
        queueMicrotask(()=>request.onerror?.(new Event('error')))
        return request
      }
      return original.call(this,key)
    }
    try{
      expect(await readScratchDraft(owner)).not.toBeNull()
      markerFault=true
      expect(await readScratchDraft(owner)).toBeNull()
      markerFault=false
      expect(await readScratchDraft(owner)).not.toBeNull()
    }finally{
      IDBObjectStore.prototype.get=original
    }
  })
})
