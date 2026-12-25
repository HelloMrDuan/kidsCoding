// Read-only planning: no provider requests, synthesis, asset or manifest writes.
// Run from apps/web with CODE_REPO set to the checked-out user repository.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {readFile,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const app=resolve(process.env.CODE_REPO,'apps/web')
const req=createRequire(join(app,'package.json'))
const {createServer}=await import(pathToFileURL(req.resolve('vite')).href)
const {voiceFor,audioHash}=await import(pathToFileURL(join(app,'scripts/ops-059-generate-audio.mjs')).href)
const {edgeProviderInfo}=await import(pathToFileURL(join(app,'scripts/ops-059-provider-edge.mjs')).href)
assert.equal(edgeProviderInfo.productionApproved,false)
const server=await createServer({root:app,configFile:false,logLevel:'error',resolve:{alias:{'@':join(app,'src')}},server:{middlewareMode:true},appType:'custom'})
try{
 const {p1U3Lessons}=await server.ssrLoadModule('/src/features/python-lab/p1-u3-lessons.ts')
 const {p1U4Lessons}=await server.ssrLoadModule('/src/features/python-lab/p1-u4-lessons.ts')
 const {pythonUnitVoice}=await server.ssrLoadModule('/src/features/python-lab/p0-u2-unit-catalog.ts')
 const {findCoachAudio,coachAudioIndex}=await server.ssrLoadModule('/src/features/lessons/voice/coach-audio.ts')
 const {speakableText}=await server.ssrLoadModule('/src/features/lessons/voice/speakable-text.ts')
 const entries=[],seen=new Set()
 const add=async (lesson,cue,category,text)=>{
  const v=pythonUnitVoice(lesson.id,cue,text)
  assert.equal(v.staticOnly,true);assert.equal(v.speaker,'xiaoxiao');assert.ok(!seen.has(v.audioKey));seen.add(v.audioKey)
  const entry={lessonId:lesson.id,lessonTitle:lesson.title,audioKey:v.audioKey,speaker:v.speaker,category,text:speakableText(v.text)}
  assert.ok(entry.text)
  const existing=findCoachAudio(v);let hasFile=false
  if(existing)try{const x=await stat(join(app,'public',existing.file.replace(/^\//,'')));hasFile=x.isFile()&&x.size>0}catch{}
  const prosody=voiceFor(entry.speaker,category),hash=audioHash(entry,prosody,edgeProviderInfo.generatorVersion)
  entries.push({...entry,plannedProsody:prosody,legacyGeneratorHash:hash,proposedFile:`/audio/coach/v1/${hash.slice(0,24)}.mp3`,status:existing&&hasFile?'existing-exact-role-text':'pending-licensed-provider',existing:existing&&hasFile?{audioKey:existing.audioKey,file:existing.file}:null})
 }
 for(const l of [...p1U3Lessons,...p1U4Lessons]){
  await add(l,'recap','opening',l.recap)
  await add(l,'demo','task',l.concept)
  await add(l,'objectives','task',l.objectives.join('。'))
  await add(l,'opening','opening',l.story)
  for(const [i,g] of l.gates.entries()){
   await add(l,`gate-${i+1}/task`,'task',g.prompt)
   for(const [j,t] of g.hints.entries())await add(l,`gate-${i+1}/hint-${j+1}`,'hint',t)
  }
  await add(l,'practice','task',l.practice.prompt)
  await add(l,'completion','completion',l.summary)
  await add(l,'next','completion',`接下来，${l.next.title}。`)
 }
 const lessonIds=[...new Set(entries.map(e=>e.lessonId))];assert.equal(lessonIds.length,14)
 const pending=entries.filter(e=>e.status==='pending-licensed-provider');const unique=new Set(pending.map(e=>e.legacyGeneratorHash))
 const indexFile=join(app,'src/features/lessons/voice/coach-audio-index.json')
 const summary={lessonIds,refs:entries.length,pendingRefs:pending.length,legacyProsodyUniqueJobs:unique.size,exactExisting:entries.length-pending.length,existingIndexEntries:coachAudioIndex.entries.length,indexSHA256:createHash('sha256').update(await readFile(indexFile)).digest('hex'),voice:'zh-CN-XiaoxiaoNeural',providerProductionApproved:false,audioGenerated:0}
 console.log(JSON.stringify({schemaVersion:1,status:'planning-only-not-approved-for-generation-or-index-publication',summary,entries},null,2))
}finally{await server.close()}
