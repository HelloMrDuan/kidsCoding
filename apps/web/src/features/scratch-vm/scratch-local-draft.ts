// This stores genuine Scratch VM .sb3 bytes locally in IndexedDB.
// It never claims a verified learner grade or uploads project content.
import {isKnownOwner,LESSON_DRAFT_OWNER_STORAGE_KEY,legacyDraftClaimable} from '@/features/lessons/legacy-draft-claim'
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
    let stamp:string|null=null
    try{stamp=window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)}catch{stamp=null}
    if(!legacyDraftClaimable(owner,stamp))return undefined
    const legacy=await readRecord(db,SCRATCH_DRAFT_LESSON_ID)
    if(legacy&&stamp!==owner){try{window.localStorage.setItem(LESSON_DRAFT_OWNER_STORAGE_KEY,owner)}catch{/* best-effort */}}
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
      tx.objectStore(STORE).put({archive,savedAt:new Date().toISOString()},[owner,SCRATCH_DRAFT_LESSON_ID])
      tx.oncomplete=()=>resolve()
      tx.onerror=()=>reject(tx.error??new Error('本机保存失败'))
      tx.onabort=()=>reject(tx.error??new Error('本机保存已取消'))
    })
  }finally{db.close()}
}

export async function removeScratchDraft(owner:string|null|undefined):Promise<void> {
  assertKnownOwner(owner)
  const db=await database()
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite')
      tx.objectStore(STORE).delete([owner,SCRATCH_DRAFT_LESSON_ID])
      // Explicit delete by the guest who claimed the legacy record also
      // clears that claimant's legacy original, so the draft cannot
      // reappear through the claim fallback. Another guest's legacy
      // record is never touched; claim/migration itself never deletes.
      let stamp:string|null=null
      try{stamp=window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)}catch{stamp=null}
      if(stamp===owner)tx.objectStore(STORE).delete(SCRATCH_DRAFT_LESSON_ID)
      tx.oncomplete=()=>resolve()
      tx.onerror=()=>reject(tx.error??new Error('删除本机草稿失败'))
      tx.onabort=()=>reject(tx.error??new Error('删除本机草稿已取消'))
    })
  }finally{db.close()}
}
