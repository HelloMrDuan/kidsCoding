import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {readFile} from 'node:fs/promises'
const app=resolve(process.env.CODE_REPO,'apps/web'),req=createRequire(join(app,'package.json'))
const {createServer}=await import(pathToFileURL(req.resolve('vite')).href)
const {voiceFor,audioHash}=await import(pathToFileURL(join(app,'scripts/ops-059-generate-audio.mjs')).href)
const server=await createServer({root:app,configFile:false,logLevel:'error',resolve:{alias:{'@':join(app,'src')}},server:{middlewareMode:true},appType:'custom'})
try{
 const {pythonUnitVoice}=await server.ssrLoadModule('/src/features/python-lab/p0-u2-unit-catalog.ts')
 const {speakableText}=await server.ssrLoadModule('/src/features/lessons/voice/speakable-text.ts')
 const {findCoachAudio}=await server.ssrLoadModule('/src/features/lessons/voice/coach-audio.ts')
 const models=[]
 for(let i=1;i<=6;i++){const m=await server.ssrLoadModule('/src/features/python-lab/p2-u1-l0'+i+'-lesson.ts');models.push(m['p2U1L0'+i+'Lesson'])}
 models.push((await server.ssrLoadModule('/src/features/python-lab/p2-u1-project.ts')).p2U1ProjectLesson)
 const entries=[],map=new Map(),seen=new Set(),reuse=[]
 const existingReceipts=JSON.parse('['+(await readFile(process.env.P0P1_RECEIPTS,'utf8')).trim().split('\n').join(',')+']')
 const originalPrivateByRecipe=new Map(existingReceipts.map(r=>[r.legacyRecipeHash,r]))
 const add=(l,key,category,text)=>{
  const v=pythonUnitVoice(l.id,key,text),e={lessonId:l.id,audioKey:v.audioKey,speaker:v.speaker,category,text:speakableText(v.text)}
  assert.ok(e.text&&!seen.has(e.audioKey));seen.add(e.audioKey)
  const prosody=voiceFor(e.speaker,category),h=audioHash(e,prosody,'ops-059-v1'),old=findCoachAudio(v),prior=originalPrivateByRecipe.get(h)
  const item={...e,prosody,newGeneratorHash:h,legacyExistingFile:old?.file??null,existingPrivateRecipe:prior?.legacyRecipeHash??null,status:old?'legacy-exact-match':prior?'existing-private-recipe':'missing-recording'}
  entries.push(item)
  if(old||prior){reuse.push(item);return}
  if(map.has(h)){map.get(h).audioKeys.push(e.audioKey);return}
  map.set(h,{id:h,audioKeys:[e.audioKey],speaker:e.speaker,text:e.text,voice:prosody.voice,rate:prosody.rate,pitch:prosody.pitch,privateFilename:h.slice(0,24)+'.mp3',receipt:null})
 }
 for(const l of models){
  assert.ok(l&&l.id.startsWith('P2-U1-')); const cue=(key,category,text)=>add(l,key,category,text)
  cue('recap','opening',l.recap);cue('demo','task',l.concept);cue('objectives','task',l.objectives.join('。'));cue('opening','opening',l.story)
  for(const [i,g] of l.gates.entries()){cue(`gate-${i+1}/task`,'task',g.prompt);for(const [j,t] of g.hints.entries())cue(`gate-${i+1}/hint-${j+1}`,'hint',t)}
  cue('practice','task',l.practice.prompt);cue('completion','completion',l.summary);cue('next','completion',`接下来，${l.next.title}。`)
 }
 assert.equal(models.length,7);assert.equal(entries.length,105)
 const missingQueue=[...map.values()]
 console.log(JSON.stringify({schemaVersion:1,generatorVersion:'ops-059-v1',productionApproved:false,prototypeOnly:true,summary:{models:models.length,refs:entries.length,reused:reuse.length,newRefs:missingQueue.reduce((n,x)=>n+x.audioKeys.length,0),missingUniqueJobs:missingQueue.length},entries,missingQueue,reuse},null,2))
}finally{await server.close()}
