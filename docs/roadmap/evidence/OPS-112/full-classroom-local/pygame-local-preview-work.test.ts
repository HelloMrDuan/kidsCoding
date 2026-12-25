import { beforeEach, describe, expect, it } from 'vitest'
import { collectPreviewWorks, readPreviewWork, savePreviewWork, deletePreviewWork } from './pygame-local-preview-work'
import { ownerScopedKey } from '@/features/lessons/owner-scoped-storage'
beforeEach(()=>localStorage.clear())
describe('local preview work storage',()=>{
 it('keeps source and inputs separate at the full source boundary, owner scoped and no legacy fallback',()=>{
  const a='user:a',b='user:b',id='P1-U4-PROJECT',source='x'.repeat(5000)
  expect(savePreviewWork(a,id,source,{scenario:'win'})).toBe(true)
  expect(readPreviewWork(a,id)).toMatchObject({source,inputs:{scenario:'win'}})
  expect(collectPreviewWorks(a)[0]).toMatchObject({lessonId:id,source:'local',localPassed:false})
  expect(collectPreviewWorks(b)).toEqual([])
  expect(savePreviewWork(b,id,'print(2)',{})).toBe(true)
  expect(readPreviewWork(b,id)?.source).toBe('print(2)')
  expect(readPreviewWork(a,id)?.source).toBe(source)
  expect(deletePreviewWork(b,id)).toBe(true)
  expect(readPreviewWork(b,id)).toBeNull()
  expect(readPreviewWork(a,id)?.source).toBe(source)
  localStorage.setItem('kids-pygame-preview-work-v1:P1-U3-L01',JSON.stringify({source:'legacy',inputs:{},savedAt:new Date().toISOString()}))
  expect(readPreviewWork('guest:abc','P1-U3-L01')).toBeNull()
 })
 it('rejects malformed preview records, unknown or out-of-scope owner or ID, oversize source',()=>{
  expect(savePreviewWork('guest','P1-U3-L01','x',{})).toBe(false)
  expect(savePreviewWork('user:a','P0-U1-L01','x',{})).toBe(false)
  expect(savePreviewWork('user:a','P1-U3-L01','x'.repeat(5001),{})).toBe(false)
  expect(savePreviewWork('user:a','P1-U3-L01','x',{expected:'answer'})).toBe(false)
  localStorage.setItem(ownerScopedKey('user:a','kids-pygame-preview-work-v1:P1-U3-L01'),JSON.stringify({source:'x',savedAt:new Date().toISOString()}))
  expect(readPreviewWork('user:a','P1-U3-L01')).toBeNull()
 })
})
