import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createReadStream, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const require=createRequire(resolve(process.env.CODE_REPO,'apps/web/package.json'))
const {chromium}=require('playwright')
const live=process.env.LIVE_OUT,audio=process.env.AUDIO_OUT,stdlib=process.env.PYTHON_STDLIB_ZIP,sfx=process.env.SFX_DIR
const hashes={'hit.wav':'2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc','miss.wav':'a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56'}
for(const [name,hash] of Object.entries(hashes))assert.equal(createHash('sha256').update(readFileSync(resolve(sfx,name))).digest('hex'),hash)
const files=new Map([...['parent.html','frame-live.html','frame-audio.html','pygame-runtime-protocol.js','pygame-audio-sink.js','pygame-run-controller.js'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),['python313.zip',stdlib],...Object.keys(hashes).map(n=>[n,resolve(sfx,n)])])
for(const [prefix,dir] of [['live',live],['audio',audio]])for(const name of ['static-pygame.js','static-pygame.wasm','pygame-pure.zip'])files.set(prefix+'/'+name,resolve(dir,name))
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!files.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(files.get(n)).on('error',()=>res.destroy()).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 console.log('Chrome',browser.version())
 const cdp=await browser.newBrowserCDPSession()
 const workers=async()=> (await cdp.send('Target.getTargets')).targetInfos.filter(x=>x.type==='worker').map(x=>x.targetId)
 const waitWorkers=async(predicate)=>{for(let i=0;i<50;i++){const w=await workers();if(predicate(w))return w;await new Promise(r=>setTimeout(r,50))}throw Error('Worker target did not reach expected state: '+JSON.stringify(await workers()))}
 for(const [name,viewport] of [['desktop',{width:960,height:600}],['tablet',{width:768,height:1024}],['phone',{width:390,height:844}]]){
  const page=await browser.newPage({viewport}), errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.ready)
  const start=async(mode='live',delay=0,ignoreAbort=false)=>{await page.evaluate(x=>{Object.assign(window,x)}, {mode,delay,ignoreAbort});await page.locator('#run').click();return page.evaluate(()=>window.started)}
  const state=async(id,phase)=>{await page.waitForFunction(({id,phase})=>window.states.some(s=>s.id===id&&s.phase===phase),{id,phase},{timeout:30000});return page.evaluate(({id,phase})=>window.states.find(s=>s.id===id&&s.phase===phase),{id,phase})}
  const waitFrame=async(id,pred='initial')=>page.waitForFunction(({id,pred})=>{const v=window.views.filter(x=>x.id===id).at(-1);return v&&({initial:v.x===320,right:v.x>320,enemy:v.enemyPixels>0}[pred]??true)},{id,pred},{timeout:30000})
  const last=id=>page.evaluate(id=>window.views.filter(v=>v.id===id).at(-1),id)
  const stop=async(id,reason)=>{await page.locator('#stop').click();const s=await state(id,'stopped');assert.equal(s.reason,reason);assert.equal(await page.locator('iframe').count(),0);return s.t-await page.evaluate(()=>window.stopAt)}
  if(name==='desktop'){
   const cold=await start('live',500,true)
   assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')
   await page.waitForTimeout(50);const coldStop=await stop(cold,'cancelled')
   const replacement=await start('live',500,true)
   await page.waitForTimeout(50);const id=await start('live')
   assert.equal((await state(replacement,'stopped')).reason,'replaced')
   await waitFrame(id);await page.waitForTimeout(650)
   const stats=await page.evaluate(({cold,replacement,id})=>({loads:window.loads,oldInit:window.sent.filter(x=>[cold,replacement].includes(x.id)&&x.kind==='INIT').length,newInit:window.sent.filter(x=>x.id===id&&x.kind==='INIT').length,gesture:window.gesture,iframeCount:document.querySelectorAll('iframe').length}),{cold,replacement,id})
   assert.equal(stats.oldInit,0);assert.equal(stats.newInit,1);assert.equal(stats.iframeCount,1);assert.ok(stats.loads.slice(0,2).every(l=>l.aborted&&l.completed));assert.equal(stats.gesture[0].active,true);assert.ok(stats.gesture[0].t<=stats.loads[0].t)
   console.log('COLD_STOP_REPLACE',JSON.stringify({coldStopMs:coldStop,...stats}));await stop(id,'ack')
   // Actual fixed Pygame CPU loop; parent heartbeat and dedicated Worker target observed.
   const spin=await start('spin');await state(spin,'running')
   const spinWorkers=await waitWorkers(w=>w.length===1), h=await page.evaluate(()=>window.heartbeat);await page.waitForTimeout(180)
   const dh=await page.evaluate(h=>window.heartbeat-h,h);assert.ok(dh>=3)
   const spinStop=await stop(spin,'ack');await waitWorkers(w=>!w.includes(spinWorkers[0]))
   console.log('NONCOOPERATIVE',JSON.stringify({heartbeatDelta:dh,stopMs:spinStop,workerBefore:1,workerAfter:0}))
   // Same real fixed Pygame loop but diagnostic frame refuses STOP: forced
   // removal must tear down actual Worker, not merely pretend it stopped.
   const force=await start('force');await state(force,'running')
   const forceWorkers=await waitWorkers(w=>w.length===1)
   const forcedMs=await stop(force,'forced');assert.ok(forcedMs>=200);await waitWorkers(w=>!w.includes(forceWorkers[0]))
   console.log('FORCED_STOP',JSON.stringify({stopMs:forcedMs,workerBefore:1,workerAfter:0}))
  }
  const id=await start('live')
  await waitFrame(id)
  const first=await last(id);assert.equal(first.x,320)
  await page.locator('canvas').focus();await page.keyboard.press('Enter');await page.keyboard.down('ArrowRight')
  await waitFrame(id,'right')
  const moved=await last(id);await page.waitForTimeout(160);const held=await last(id);assert.ok(held.x>moved.x)
  await page.keyboard.up('ArrowRight');await page.waitForTimeout(120);const released=await last(id);await page.waitForTimeout(150);assert.equal((await last(id)).x,released.x)
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(150);assert.ok((await last(id)).x>released.x)
  await page.locator('#outside').focus();await page.waitForTimeout(100);const blur=await last(id);await page.waitForTimeout(150);assert.equal((await last(id)).x,blur.x)
  await page.locator('canvas').focus();await page.keyboard.down('ArrowRight');await page.waitForTimeout(150);assert.equal((await last(id)).x,blur.x)
  await page.keyboard.up('ArrowRight');await page.keyboard.down('ArrowLeft');await page.waitForTimeout(150);await page.keyboard.up('ArrowLeft');await page.waitForTimeout(100)
  const left=await last(id);assert.ok(left.x<blur.x)
  await waitFrame(id,'enemy');await page.keyboard.press('p');await page.waitForTimeout(100);const paused=await last(id);await page.waitForTimeout(200);assert.equal((await last(id)).enemyY,paused.enemyY)
  await page.keyboard.press('p');await page.waitForTimeout(250);assert.notEqual((await last(id)).enemyY,paused.enemyY)
  const frames=await page.evaluate(id=>window.views.filter(v=>v.id===id),id)
  const ms=await stop(id,'ack');const finalSeq=(await last(id)).seq;assert.equal(await page.evaluate(()=>window.replayFrame()),false)
  const restart=await start('live');await waitFrame(restart);assert.equal((await last(restart)).x,320);await page.waitForTimeout(100)
  assert.equal((await last(id)).seq,finalSeq)
  console.log('LIVE',JSON.stringify({name,first:first.x,moved:moved.x,held:held.x,released:released.x,blur:blur.x,left:left.x,paused:paused.enemyY,frames:frames.length,stopMs:ms,restartX:320,staleReplayRejected:true}))
  await stop(restart,'ack')
  if(name==='desktop'){
   const id=await start('audio');await state(id,'done')
   await page.waitForTimeout(100)
   const a=await page.evaluate(id=>({output:window.stdout.filter(x=>x.id===id).at(-1)?.text,nonzero:window.audioSamples.filter(x=>x.id===id&&x.peak>0).length,acks:window.sent.filter(x=>x.id===id&&x.kind==='PCM_ACK').length,done:window.raw.find(x=>x.id===id&&x.kind==='DONE')?.detail}),id)
   assert.match(a.output,/score 10.*lives 2.*events hit,miss/);assert.ok(a.nonzero>0);assert.equal(a.acks,a.done.blocks);assert.equal(await page.evaluate(()=>window.replayPCM()),false)
   console.log('AUDIO_DONE',JSON.stringify(a))
   const id2=await start('audio')
   await page.waitForFunction(id=>window.audioSamples.some(x=>x.id===id&&x.peak>0),id2,{timeout:30000})
   const stopMs=await stop(id2,'ack');await page.waitForTimeout(300)
   const post=await page.evaluate(id=>({blocks:window.audioSamples.filter(x=>x.id===id&&x.t>window.stopAt+100).length,nonzero:window.audioSamples.filter(x=>x.id===id&&x.t>window.stopAt+100&&x.peak>0).length,late:window.replayPCM()}),id2)
   assert.ok(post.blocks>0);assert.equal(post.nonzero,0);assert.equal(post.late,false)
   console.log('AUDIO_STOP',JSON.stringify({stopMs,...post}))
  }
  await page.evaluate(()=>window.dispose());assert.equal(await page.locator('iframe').count(),0);assert.deepEqual(errors,[]);await page.close()
 }
 console.log('PASS actual product controller: strict fresh opaque iframe real Pygame Worker, cold cancel/replacement, worker target hard stop, real Canvas/input and audio; fixed fixtures only.')
}finally{if(browser)await browser.close();server.close()}
