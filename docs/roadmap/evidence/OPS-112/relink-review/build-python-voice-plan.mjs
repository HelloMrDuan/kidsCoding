// Read-only actual classroom cue extraction; no remote requests or synthesis.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const app=resolve(process.env.CODE_REPO,'apps/web')
const req=createRequire(join(app,'package.json')), {createServer}=await import(pathToFileURL(req.resolve('vite')).href)
const {voiceFor,audioHash}=await import(pathToFileURL(join(app,'scripts/ops-059-generate-audio.mjs')).href)
const server=await createServer({root:app,configFile:false,logLevel:'error',resolve:{alias:{'@':join(app,'src')}},server:{middlewareMode:true},appType:'custom'})
const newVersion='ops-059-azure-speech-pilot-v1'
const legacyManifest=JSON.parse(await readFile(process.env.MAIN_VOICE_MANIFEST,'utf8'))
const legacyIndex=JSON.parse(await readFile(process.env.MAIN_VOICE_INDEX,'utf8'))
assert.equal(legacyManifest.productionApproved,false);assert.equal(legacyManifest.summary.uniqueClips,3440)
const oldByKey=new Map(legacyIndex.entries.map(x=>[x.audioKey,x]))
const oldByText=new Map(legacyIndex.entries.map(x=>[x.speaker+'\0'+x.text,x]))
const escapes=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
try{
 const cat=await server.ssrLoadModule('/src/features/python-lab/p0-u2-unit-catalog.ts')
 const {p1U3Lessons}=await server.ssrLoadModule('/src/features/python-lab/p1-u3-lessons.ts')
 const {p1U4Lessons}=await server.ssrLoadModule('/src/features/python-lab/p1-u4-lessons.ts')
 const {p0U1Project}=await server.ssrLoadModule('/src/features/python-lab/p0-u1-project.ts')
 const {P0_U2_L01_VOICE:special}=await server.ssrLoadModule('/src/features/python-lab/p0-u2-l01-voice.ts')
 const {PYTHON_TRIAL_EXPECTED_OUTPUT}=await server.ssrLoadModule('/src/features/python-lab/python-lab-grade.ts')
 const {pythonPracticeLessons}=await server.ssrLoadModule('/src/features/python-lab/python-multi-grade.ts')
 const {pythonHintLayers}=await server.ssrLoadModule('/src/features/python-lab/python-error-hints.ts')
 const {speakableText}=await server.ssrLoadModule('/src/features/lessons/voice/speakable-text.ts')
 const entries=[],seen=new Set()
 const add=(lessonId,category,v)=>{
   const e={lessonId,audioKey:v.audioKey,speaker:v.speaker??'xiaoxiao',category,text:speakableText(v.text)}
   assert.ok(e.text);assert.ok(!seen.has(e.audioKey));seen.add(e.audioKey)
   const existing=oldByKey.get(e.audioKey), exact=existing?.speaker===e.speaker&&existing?.text===e.text?existing:oldByText.get(e.speaker+'\0'+e.text)
   const prosody=voiceFor(e.speaker,category), hash=audioHash(e,prosody,newVersion)
   entries.push({...e,prosody,newGeneratorHash:hash,legacyExistingFile:exact?.file??null,status:exact?'legacy-recording-requires-rights-or-replacement':'missing-recording'})
 }
 const models=[p0U1Project,...cat.pythonUnitLessons,...cat.pythonU3Lessons,...cat.pythonU4Lessons,...cat.pythonP1ArtLessons,...cat.pythonP1CaveLessons,...p1U3Lessons,...p1U4Lessons]
 for(const l of models){
   const cue=(key,category,text)=>add(l.id,category,cat.pythonUnitVoice(l.id,key,text))
   cue('recap','opening',l.recap);cue('demo','task',l.concept);cue('objectives','task',l.objectives.join('。'));cue('opening','opening',l.story)
   for(const [i,g] of l.gates.entries()){cue(`gate-${i+1}/task`,'task',g.prompt);for(const [j,t] of g.hints.entries())cue(`gate-${i+1}/hint-${j+1}`,'hint',t)}
   cue('practice','task',l.practice.prompt);cue('completion','completion',l.summary);cue('next','completion',`接下来，${l.next.title}。`)
 }
 for(const k of ['opening','recap','objectives','concept','demo','practice','completion','next']){
   const category=['opening','recap'].includes(k)?'opening':['completion','next'].includes(k)?'completion':'task';add('P0-U2-L01',category,special[k])
 }
 for(const clip of special.success)add('P0-U2-L01','completion',clip)
 for(const g of special.tasks){add('P0-U2-L01','task',g.task);for(const clip of g.hints)add('P0-U2-L01','hint',clip);add('P0-U2-L01','error',g.correction)}
 add('P0-U1-L01','task',{audioKey:'P0-U1-L01/task',text:`任务：让 Python 程序只打印一行：${PYTHON_TRIAL_EXPECTED_OUTPUT}。自己修改代码，再点击运行。`})
 add('P0-U1-L01','hint',{audioKey:'P0-U1-L01/hint-1',text:'提示：Python 用 print 向屏幕输出内容。'})
 for(const [id,l] of Object.entries(pythonPracticeLessons))if(/^P0-U1-L0[2-6]$/.test(id)){add(id,'task',{audioKey:id+'/task',text:l.prompt});add(id,'hint',{audioKey:id+'/hint-1',text:l.hint})}
 for(const [expected,error,wrong] of [['syntax','SyntaxError',false],['indentation','IndentationError',false],['name','NameError',false],['type','TypeError',false],['value','ValueError',false],['timeout','timeout',false],['wrong-output',null,true],['engine','NetworkError',false],['unknown',null,false]]){
   const x=pythonHintLayers(error,wrong);assert.equal(x.kind,expected);for(const [i,text] of x.layers.entries())add('python-shared','error',{audioKey:`python-shared/error-hint-${expected}-${i+1}`,text})
 }
 function jobs(rows){
   const map=new Map()
   for(const x of rows){
     const old=map.get(x.newGeneratorHash); if(old){old.audioKeys.push(x.audioKey);continue}
     const {voice,rate,pitch}=x.prosody
     map.set(x.newGeneratorHash,{id:x.newGeneratorHash,audioKeys:[x.audioKey],speaker:x.speaker,text:x.text,voice,rate,pitch,ssml:`<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-CN"><voice name="${voice}"><prosody rate="${rate}" pitch="${pitch}">${escapes(x.text)}</prosody></voice></speak>`,privateFilename:x.newGeneratorHash.slice(0,24)+'.mp3',receipt:null})
   }
   return [...map.values()]
 }
 const missing=entries.filter(x=>x.status==='missing-recording')
 const groups={P0:missing.filter(x=>x.lessonId.startsWith('P0-')),P1:missing.filter(x=>x.lessonId.startsWith('P1-')),shared:missing.filter(x=>x.lessonId==='python-shared')}
 // Rebuild alternative for the entire inherited catalog iff independent legacy rights cannot be verified.
 const historical=legacyManifest.entries.map(x=>{const prosody={voice:x.voice,rate:x.rate,pitch:x.pitch};return {audioKey:x.audioKey,speaker:x.speaker,text:x.text,prosody,newGeneratorHash:audioHash(x,prosody,newVersion)}})
 const queue=jobs(missing),replacement=jobs([...historical,...missing])
 const summary={modelCount:models.length,lessonAndProjectCount:new Set(entries.filter(x=>x.lessonId!=='python-shared').map(x=>x.lessonId)).size,pythonAudioOccurrences:entries.length,existingLegacyRefs:entries.length-missing.length,missingRefs:missing.length,missingUniqueJobs:queue.length,byRoute:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,{refs:v.length,uniqueJobs:jobs(v).length}])),historicalRefs:historical.length,historicalReplacementJobs:jobs(historical).length,combinedReplacementJobs:replacement.length,missingTextCharacters:queue.reduce((n,x)=>n+[...x.text].length,0),combinedTextCharacters:replacement.reduce((n,x)=>n+[...x.text].length,0),generated:0}
 console.log(JSON.stringify({schemaVersion:1,generatorVersion:newVersion,productionApproved:false,summary,entries,missingQueue:queue,conditionalFullReplacementQueue:replacement},null,2))
}finally{await server.close()}
