/** OPS-112 local-only preview works; no formal course or cloud enrollment. */
import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import { ownerScopedKey, writeOwnerScoped, removeOwnerScoped } from '@/features/lessons/owner-scoped-storage'
import { copyPygameInputs, type PygameInputs } from './pygame-runtime-inputs'
import { isPygameSource } from './pygame-runtime-protocol'
import { p1U3Lessons } from './p1-u3-lessons'
import { p1U4Lessons } from './p1-u4-lessons'
import type { PortfolioWork } from '@/features/progress/portfolio-works'

const lessons = [...p1U3Lessons,...p1U4Lessons]
const key = (id:string) => 'kids-pygame-preview-work-v1:'+id
export type PreviewWork = { source:string; inputs:PygameInputs; savedAt:string }
function parse(id:string, raw:string|null): PreviewWork|null {
 if(!lessons.some(x=>x.id===id)||!raw||raw.length>18000)return null
 try{
  const item=JSON.parse(raw)
  const inputs=item.inputs===undefined?undefined:copyPygameInputs(item.inputs)
  if(!isPygameSource(item.source)||!inputs||(typeof item.savedAt!=='string'||!Number.isFinite(Date.parse(item.savedAt))))return null
  return {source:item.source,inputs,savedAt:item.savedAt}
 }catch{return null}
}
export function readPreviewWork(owner:string|null|undefined,id:string):PreviewWork|null {
 if(!isKnownOwner(owner)||typeof window==='undefined')return null
 try{return parse(id,window.localStorage.getItem(ownerScopedKey(owner,key(id))))}catch{return null}
}
export function savePreviewWork(owner:string,id:string,source:string,inputs:unknown):boolean {
 const savedAt=new Date().toISOString()
 const row=parse(id,JSON.stringify({source,inputs,savedAt}))
 return !!row&&writeOwnerScoped(owner,key(id),JSON.stringify(row))
}
export function deletePreviewWork(owner:string|null|undefined,id:string):boolean {
 return lessons.some(x=>x.id===id)&&removeOwnerScoped(owner,key(id))
}
export function collectPreviewWorks(owner:string|null|undefined):PortfolioWork[] {
 return lessons.flatMap(lesson=>{
  const row=readPreviewWork(owner,lesson.id)
  return row?[{id:'pygame-preview:'+lesson.id,kind:'python' as const,lessonId:lesson.id,title:lesson.title,meta:'Pygame · 本机预览作品',updatedAt:row.savedAt,source:'local' as const,href:'/learn/pygame-local-preview/'+lesson.id+'?work=1',cover:{type:'code' as const,lines:row.source.split('\n').filter(x=>x.trim()).slice(0,4).map(x=>x.slice(0,40))},localPassed:false}]:[]
 })
}
