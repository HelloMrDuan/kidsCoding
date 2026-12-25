import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createReadStream,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const require=createRequire(resolve(process.env.CODE_REPO,'apps/web/package.json'))
const {chromium}=require('playwright')
const files=new Map([...['parent.html','frame.html','pygame-runtime-protocol.js','pygame-audio-sink.js','pygame-run-controller.js','static-pygame.js','static-pygame.wasm','pygame-pure.zip'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),['python313.zip',process.env.PYTHON_STDLIB_ZIP]])
for(const [n,sha] of Object.entries({'hit.wav':'2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc','miss.wav':'a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56'})){const path=resolve(process.env.SFX_DIR,n);assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),sha);files.set(n,path)}
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!files.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(files.get(n)).on('error',()=>res.destroy()).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});console.log('Chrome',browser.version())
 const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.ready)
 const run=async mode=>{await page.evaluate(mode=>window.mode=mode,mode);await page.locator('#run').click();return page.evaluate(()=>window.started)}
 const state=async(id,phase)=>{await page.waitForFunction(({id,phase})=>window.states.some(s=>s.id===id&&s.phase===phase),{id,phase},{timeout:30000});return page.evaluate(({id,phase})=>window.states.find(s=>s.id===id&&s.phase===phase),{id,phase})}
 const waitFrame=async(id,seq=1)=>page.waitForFunction(({id,seq})=>window.frames.some(v=>v.id===id&&v.seq>=seq),{id,seq},{timeout:30000})
 const last=id=>page.evaluate(id=>window.frames.filter(v=>v.id===id).at(-1),id)
 const stop=async id=>{await page.locator('#stop').click();const s=await state(id,'stopped');assert.equal(s.reason,'ack');return s.t-await page.evaluate(()=>window.stopAt)}
 const live=await run('fixed-live');await waitFrame(live);assert.equal((await last(live)).x,320)
 await page.keyboard.press('Enter');await page.keyboard.down('ArrowRight');await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.x>328,live)
 const moved=await last(live);await page.keyboard.up('ArrowRight');await page.waitForTimeout(120);const parked=await last(live);await page.waitForTimeout(150);assert.equal((await last(live)).x,parked.x)
 await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.enemyY!=null,live);await page.keyboard.press('p');await page.waitForTimeout(100);const paused=await last(live);assert.notEqual(paused.enemyY,null);await page.waitForTimeout(180);assert.equal((await last(live)).enemyY,paused.enemyY);await page.keyboard.press('p');await page.waitForTimeout(220);assert.notEqual((await last(live)).enemyY,paused.enemyY)
 const liveStop=await stop(live);assert.equal(await page.evaluate(()=>window.replayFrame()),false)
 console.log('LIVE',JSON.stringify({id:live,x:moved.x,parked:parked.x,pausedY:paused.enemyY,stopMs:liveStop,oldRejected:true}))
 const audio=await run('fixed-audio');await state(audio,'done');await page.waitForTimeout(150)
 const summary=async id=>page.evaluate(id=>({id,actual:window.raw.find(x=>x.id===id&&x.kind==='DONE')?.detail,output:window.stdout.filter(x=>x.id===id&&x.text.includes(' | events ')).at(-1)?.text,frames:window.frames.filter(x=>x.id===id).length,nonzero:window.audioSamples.filter(x=>x.id===id&&x.peak>0).length,frameAcks:window.sent.filter(x=>x.id===id&&x.kind==='FRAME_ACK').length,pcmAcks:window.sent.filter(x=>x.id===id&&x.kind==='PCM_ACK').length}),id)
 const sound=await summary(audio);assert.match(sound.output,/score 10.*lives 2.*events hit,miss/);assert.ok(sound.frames>0&&sound.nonzero>0);assert.equal(sound.frames,sound.frameAcks);assert.equal(sound.actual.pcmSeq,sound.pcmAcks)
 assert.equal(await page.evaluate(()=>window.replayPCM()),false)
 const silent=await run('fixed-silent');await state(silent,'done');await page.waitForTimeout(150)
 const silence=await summary(silent);assert.equal(silence.output,sound.output);assert.ok(silence.frames>0);assert.equal(silence.nonzero,0);assert.equal(silence.actual.pcmNonzero,0)
 console.log('LIVE_FRAME_AND_PCM',JSON.stringify({sound,silence}))
 const clickAt=async(x,y)=>{const box=await page.locator('canvas').boundingBox();await page.mouse.click(box.x+x/640*box.width,box.y+y/360*box.height)}
 const read=async(id,seq)=>{await waitFrame(id,seq);return page.evaluate(({id,seq})=>({frame:window.frames.find(x=>x.id===id&&x.seq===seq),state:window.raw.filter(x=>x.id===id&&x.kind==='STATE')[seq-1]?.detail,click:window.raw.filter(x=>x.id===id&&x.kind==='POINTER_STATE').at(-1)?.detail}),{id,seq})}
 for(const mode of ['win','lose','project']){
  const id=await run('fixed-'+mode);await state(id,'running');await page.waitForFunction(id=>window.raw.some(x=>x.id===id&&x.kind==='FOCUS_STATE'&&x.detail===0),id)
  const initial=await read(id,1);assert.equal(initial.state.state,mode==='lose'?'lose':'win')
  await clickAt(240,255);const outside=await read(id,2);assert.equal(outside.state.state,initial.state.state)
  await clickAt(320,255);const reset=await read(id,3);assert.equal(reset.state.state,'ready');assert.equal(reset.state.bricks,8);assert.equal(reset.state.score,0);assert.equal(reset.state.lives,3);assert.equal(reset.frame.bricks,8);assert.equal(reset.click.result,0)
  assert.equal(await page.evaluate(id=>window.sent.filter(x=>x.id===id&&x.kind==='KEY').length,id),0)
  console.log('UNIFIED_RETRY',JSON.stringify({mode,initial,outside,reset}));await stop(id)
 }
 const spin=await run('fixed-spin');await state(spin,'running');const cdp=await browser.newBrowserCDPSession();const workers=async()=> (await cdp.send('Target.getTargets')).targetInfos.filter(x=>x.type==='worker')
 let beforeWorkers=await workers();assert.equal(beforeWorkers.length,1);const workerId=beforeWorkers[0].targetId
 const h=await page.evaluate(()=>window.heartbeat);await page.waitForTimeout(180);const delta=await page.evaluate(h=>window.heartbeat-h,h);assert.ok(delta>=3)
 const spinStop=await stop(spin);const waitStarted=Date.now();while((await workers()).some(x=>x.targetId===workerId)&&Date.now()-waitStarted<5000)await page.waitForTimeout(50);assert.ok(!(await workers()).some(x=>x.targetId===workerId));const workerRetireMs=Date.now()-waitStarted
 const fresh=await run('fixed-live');await waitFrame(fresh);assert.equal((await last(fresh)).x,320);await stop(fresh)
 console.log('UNIFIED_STOP_RESTART',JSON.stringify({delta,spinStop,workerRetireMs,workerAfter:0,freshX:320}))
 const loads=await page.evaluate(()=>window.assetLoads);assert.ok(loads.every(x=>x.slice(0,4).join(',')==='static-pygame.js,static-pygame.wasm,python313.zip,pygame-pure.zip'))
 assert.deepEqual(errors,[]);assert.deepEqual(await page.evaluate(()=>window.states.filter(s=>s.phase==='error')),[])
 console.log('PASS one exact static WASM/JS bundle, original four fixed course sources, unified controller, real visual/input/PCM and hard stop; no arbitrary learner execution.')
}finally{if(browser)await browser.close();server.close()}
