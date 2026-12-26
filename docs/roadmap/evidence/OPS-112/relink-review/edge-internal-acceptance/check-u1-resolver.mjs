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
 const all=JSON.parse(await readFile('/tmp/kc-edge-acceptance-batch/playback/u1-private-index-entries.json','utf8'))
 for(const e of all){
   const [id,...cue]=e.audioKey.split('/')
   const v=pythonUnitVoice(id,cue.join('/'),e.text)
   const found=findCoachAudio(v); assert.equal(found?.audioKey,e.audioKey);assert.equal(found?.file,e.file);assert.equal(found?.speaker,e.speaker)
   const bytes=await readFile(join(app,'public',found.file.replace(/^\//,'')));assert.equal(createHash('sha256').update(bytes).digest('hex'),e.sha256)
 }
 console.log('Actual app resolver:',all.length,'/105 exact key/text/speaker/MP3 SHA passed; original shared code; private local index only.')
}finally{await s.close()}
