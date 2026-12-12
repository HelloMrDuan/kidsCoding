// This stores genuine Scratch VM .sb3 bytes locally in IndexedDB.
// It never claims a verified learner grade or uploads project content.
import {claimLegacyDraftsExclusive,isConcreteGuestOwner,isKnownOwner} from '@/features/lessons/legacy-draft-claim'
export const SCRATCH_DRAFT_LESSON_ID='G3-U1-L02'
const DATABASE='kidscoding-scratch-local-v1'
const STORE='projects'
const LIMIT=5_000_000

export function isScratchArchive(value:unknown):value is ArrayBuffer {
  if(!(value instanceof ArrayBuffer)||value.byteLength<300||value.byteLength>LIMIT)return false
  const header=new Uint8Array(value,0,2)
  return header[0]===0x50&&header[1]===0x4b
}

function database():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined'){reject(new Error('浏览器不支持 IndexedDB'));return}
    const request=indexedDB.open(DATABASE,1)
    request.onupgradeneeded=()=>{
      if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE)
    }
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error??new Error('本机数据库打开失败'))
    request.onblocked=()=>reject(new Error('本机数据库被其他页面占用'))
  })
}

function assertKnownOwner(owner:string|null|undefined):asserts owner is string {
  if(!isKnownOwner(owner))throw new Error('当前账号无法确认，无法读写本机草稿。')
}
/** OPS-057-style deletion marker beside the drafts (see scratch-g2-draft). */
function deletedMarkerKey(owner:string):[string,string]{return [owner,`deleted-v1:${SCRATCH_DRAFT_LESSON_ID}`]}
async function hasDeletedMarker(db:IDBDatabase,owner:string):Promise<boolean>{
  return await new Promise((resolve)=>{
    const req=db.transaction(STORE,'readonly').objectStore(STORE).get(deletedMarkerKey(owner))
    req.onsuccess=()=>resolve(req.result!==undefined)
    // Marker read error is not "no marker": fail closed so a deleted
    // migrated draft can never resurrect through a storage fault
    // (same rule as isLegacyDeleted). The historical original stays.
    req.onerror=()=>resolve(true)
  })
}
async function readRecord(db:IDBDatabase,key:IDBValidKey):Promise<unknown> {
  return await new Promise((resolve,reject)=>{
    const req=db.transaction(STORE,'readonly').objectStore(STORE).get(key)
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error??new Error('草稿读取失败'))
  })
}
async function readOwnedRecord(owner:string):Promise<unknown> {
  const db=await database()
  try {
    const scoped=await readRecord(db,[owner,SCRATCH_DRAFT_LESSON_ID])
    if(scoped)return scoped
    if(!isConcreteGuestOwner(owner))return undefined
    if(await hasDeletedMarker(db,owner))return undefined
    const legacy=await readRecord(db,SCRATCH_DRAFT_LESSON_ID)
    if(!legacy)return undefined
    // Exclusive claim confirmed under a cross-tab lock before release;
    // a racing guest or failed stamp write keeps the archive unread.
    if(!(await claimLegacyDraftsExclusive(owner)))return undefined
    return legacy
  }finally{db.close()}
}
export async function readScratchDraft(owner:string|null|undefined):Promise<ArrayBuffer|null> {
  assertKnownOwner(owner)
  const record=await readOwnedRecord(owner) as {archive?:unknown}|undefined
  return isScratchArchive(record?.archive)?record.archive:null
}
export type ScratchDraftMeta = { savedAt: string; bytes: number }

export async function readScratchDraftMeta(owner:string|null|undefined):Promise<ScratchDraftMeta|null> {
  assertKnownOwner(owner)
  const record=await readOwnedRecord(owner)
  if(!record||typeof record!=='object')return null
  const {archive,savedAt}=record as {archive?:unknown;savedAt?:unknown}
  if(!isScratchArchive(archive)||typeof savedAt!=='string'||!Number.isFinite(Date.parse(savedAt)))return null
  return {savedAt,bytes:archive.byteLength}
}
export async function saveScratchDraft(owner:string|null|undefined,archive:ArrayBuffer):Promise<void> {
  assertKnownOwner(owner)
  if(!isScratchArchive(archive))throw new Error('不是有效的 Scratch 项目文件')
  const db=await database()
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite')
      tx.oncomplete=()=>resolve()
      // Blocked/aborted writes reject friendly, never uncaught/raw DOMException.
      tx.onerror=()=>reject(new Error('本机保存失败，请重试。'))
      tx.onabort=()=>reject(new Error('本机保存失败，请重试。'))
      try{
        tx.objectStore(STORE).put({archive,savedAt:new Date().toISOString()},[owner,SCRATCH_DRAFT_LESSON_ID])
        tx.objectStore(STORE).delete(deletedMarkerKey(owner))
      }catch{reject(new Error('本机保存失败，请重试。'))}
    })
  }finally{db.close()}
}

export async function removeScratchDraft(owner:string|null|undefined):Promise<void> {
  assertKnownOwner(owner)
  const db=await database()
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite')
      tx.oncomplete=()=>resolve()
      tx.onerror=()=>reject(new Error('删除本机草稿失败，请重试。'))
      tx.onabort=()=>reject(new Error('删除本机草稿失败，请重试。'))
      try{
        tx.objectStore(STORE).delete([owner,SCRATCH_DRAFT_LESSON_ID])
        // Explicit delete records an owner-scoped deletion marker; the
        // historical original is preserved and cannot resurrect through
        // the claim fallback for this owner.
        tx.objectStore(STORE).put({deletedAt:new Date().toISOString()},deletedMarkerKey(owner))
      }catch{reject(new Error('删除本机草稿失败，请重试。'))}
    })
  }finally{db.close()}
}
