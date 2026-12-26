import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {join,resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const app=resolve(process.env.CODE_REPO,'apps/web')
const require=createRequire(join(app,'package.json')), {createServer}=await import(pathToFileURL(require.resolve('vite')).href)
const plan=JSON.parse(await readFile(process.env.CUE_QUEUE,'utf8'))
const entries=plan.entries.filter(x=>x.legacyExistingFile)
assert.equal(entries.length,39)
const s=await createServer({root:app,configFile:false,logLevel:'error',resolve:{alias:{'@':join(app,'src')}},server:{middlewareMode:true},appType:'custom'})
try{
 const {findCoachAudio}=await s.ssrLoadModule('/src/features/lessons/voice/coach-audio.ts')
 let exactKey=0,reusedCompleteText=0,changedFromAudit=0,records=[]
 for(const e of entries){
  const actual=findCoachAudio(e)
  assert.ok(actual);assert.equal(actual.speaker,e.speaker);assert.equal(actual.text,e.text)
  const bytes=await readFile(join(app,'public',actual.file.replace(/^\//,'')))
  assert.ok(bytes.length>0)
  if(actual.audioKey===e.audioKey)exactKey++;else reusedCompleteText++
  if(actual.file!==e.legacyExistingFile)changedFromAudit++
  records.push({key:e.audioKey,selectedKey:actual.audioKey,selectedFile:actual.file,auditFile:e.legacyExistingFile,byteSha256:createHash('sha256').update(bytes).digest('hex')})
 }
 console.log(JSON.stringify({exactKey,reusedCompleteText,changedFromAudit,total:records.length,records,productionApproved:false},null,2))
}finally{await s.close()}
