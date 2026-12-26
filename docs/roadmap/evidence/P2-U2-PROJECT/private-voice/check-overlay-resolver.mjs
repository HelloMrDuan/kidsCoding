import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {join,resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const app=resolve(process.env.CODE_REPO,'apps/web')
const require=createRequire(join(app,'package.json'))
const {createServer}=await import(pathToFileURL(require.resolve('vite')).href)
const s=await createServer({root:app,configFile:false,logLevel:'error',resolve:{alias:{'@':join(app,'src')}},server:{middlewareMode:true},appType:'custom'})
try{
 const {findCoachAudio}=await s.ssrLoadModule('/src/features/lessons/voice/coach-audio.ts')
 const {pythonUnitVoice}=await s.ssrLoadModule('/src/features/python-lab/p0-u2-unit-catalog.ts')
 const entries=JSON.parse(await readFile(process.env.PRIVATE_INDEX_ENTRIES,'utf8'))
 let count=0, files=new Set()
 for(const e of entries){
   const [id,...cue]=e.audioKey.split('/'),v=pythonUnitVoice(id,cue.join('/'),e.text),found=findCoachAudio(v)
   assert.equal(found?.audioKey,e.audioKey);assert.equal(found?.file,e.file);assert.equal(found?.speaker,e.speaker);assert.equal(found?.text,e.text)
   const bytes=await readFile(join(app,'public',found.file.replace(/^\//,'')));assert.equal(createHash('sha256').update(bytes).digest('hex'),e.sha256)
   files.add(found.file);count++
 }
 console.log(JSON.stringify({exactKeyTextSpeakerAndBytes:count,distinctFiles:files.size,localOnly:true}))
}finally{await s.close()}
