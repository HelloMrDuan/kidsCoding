import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync,createReadStream,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const require=createRequire(resolve(process.env.CODE_REPO,'apps/web/package.json')),{chromium}=require('playwright')
const out=process.env.RUNTIME_OUT
const candidates={js:resolve(out,'static-pygame.js'),wasm:resolve(out,'static-pygame.wasm'),stdlib:process.env.PYTHON_STDLIB_ZIP,pygame:resolve(out,'pygame-pure.zip'),hit:resolve(process.env.SFX_DIR,'hit.wav'),miss:resolve(process.env.SFX_DIR,'miss.wav')}
const fixedNames={js:'static-pygame.js',wasm:'static-pygame.wasm',stdlib:'python313.zip',pygame:'pygame-pure.zip',hit:'hit.wav',miss:'miss.wav'}
const manifest=Object.fromEntries(Object.entries(candidates).map(([key,path])=>[key,{bytes:statSync(path).size,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')}]))
const files=new Map([...['pygame-runtime-protocol.js','pygame-runtime-inputs.js','pygame-runtime-assets.js','pygame-run-controller.js','pygame-audio-sink.js'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),['frame.html',process.env.FRAME],...Object.entries(candidates).map(([key,path])=>['pygame-classroom-runtime/v1/'+fixedNames[key],path])])
const parent=readFileSync(fileURLToPath(new URL('live-parent.html',import.meta.url)),'utf8').replace('/* TEST_TRUSTED_MANIFEST */',JSON.stringify(manifest))
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(n==='parent.html'){res.setHeader('Content-Type','text/html');return res.end(parent)}if(!files.has(n)){res.writeHead(404);return res.end()}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(files.get(n)).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')

const cases=JSON.parse(readFileSync(process.env.CASES_JSON,'utf8'))
const find=(id,gate,index)=>cases.find(c=>c.id===id&&c.gate===gate&&c.index===index)
const liveSource=find('P1-U4-L06',0,0).reference
const audioCase=find('P1-U3-L05',0,1)
const winCase=find('P1-U3-L06',0,0)
let browser
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE})
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.ready)
 const run=async(source,inputs={},audio=false)=>{await page.locator('#source').fill(source);await page.evaluate(({inputs,audio})=>Object.assign(window,{inputs,assetAudio:audio}),{inputs,audio});await page.locator('#run').click();return page.evaluate(()=>window.started)}
 const state=async(id,phase)=>{await page.waitForFunction(([id,phase])=>window.states.some(s=>s.id===id&&s.phase===phase),[id,phase],{timeout:100000});return page.evaluate(([id,phase])=>window.states.find(s=>s.id===id&&s.phase===phase),[id,phase])}
 const last=id=>page.evaluate(id=>window.frames.filter(x=>x.id===id).at(-1),id)
 const frame=async(id)=>page.waitForFunction(id=>window.frames.some(x=>x.id===id),id,{timeout:30000})
 const stop=async id=>{await page.locator('#stop').click();const s=await state(id,'stopped');assert.equal(await page.locator('iframe').count(),0);return s.t-await page.evaluate(()=>window.stopAt)}
 const summarize=async id=>page.evaluate(id=>{const a=window.frames.filter(x=>x.id===id);const gaps=a.slice(1).map((x,i)=>x.t-a[i].t).sort((x,y)=>x-y);const first=a[0],last=a.at(-1),audio=window.audioSamples.filter(x=>x.id===id&&x.peak>0),events=window.pcm.filter(x=>x.id===id);return {id,frames:a.length,fps:a.length>1?(a.length-1)*1000/(last.t-first.t):0,p95Gap:gaps[Math.floor(gaps.length*.95)],peak:Math.max(0,...audio.map(x=>x.peak)),nonzeroAudio:audio.length,pcm:events.length,nonzeroPCM:events.filter(x=>x.nonzero).length,output:window.stdout.filter(x=>x.id===id).map(x=>x.text).join(''),first,last}},id)
 const playKeys=async id=>{
   await frame(id);assert.equal((await last(id)).x,320)
   await page.keyboard.press('Enter');await page.keyboard.down('ArrowRight')
   await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.x>336,id)
   const moved=await last(id);await page.keyboard.up('ArrowRight');await page.waitForTimeout(160);const parked=await last(id);await page.waitForTimeout(250);assert.equal((await last(id)).x,parked.x)
   await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.enemyY!=null,id)
   await page.keyboard.press('p');await page.waitForTimeout(200);const frozen=await last(id);await page.waitForTimeout(300);assert.equal((await last(id)).enemyY,frozen.enemyY)
   await page.keyboard.press('p');await page.waitForFunction(([id,y])=>window.frames.filter(x=>x.id===id).at(-1)?.enemyY!==y,[id,frozen.enemyY])
   await page.keyboard.press('r');await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.x===320,id)
   const input=await page.evaluate(()=>window.hostEvents.findLast(e=>e.key==='ArrowRight'))
   return {moved:moved.x,parked:parked.x,frozenY:frozen.enemyY,firstMovementAfterKeyMs:moved.t-input.t}
 }
 let id=await run(liveSource);const desktop=await playKeys(id);await page.waitForTimeout(2500);const liveStop=await stop(id);assert.equal(await page.evaluate(()=>window.replayFrame()),false);console.log(JSON.stringify({desktop,liveStop,...await summarize(id)}))
 const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await page.setViewportSize({width:375,height:812})
 id=await run(liveSource);const constrained=await playKeys(id);const started=Date.now()
 await state(id,'done');assert.equal(await page.locator('iframe').count(),0)
 const slow=await summarize(id);assert.match(slow.output,/60-second session complete/);console.log(JSON.stringify({constrained,cpuRate:4,afterKeyActionWaitMs:Date.now()-started,viewport:375,...slow}))
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await page.setViewportSize({width:1440,height:900})
 id=await run(audioCase.reference,audioCase.inputs,true);await state(id,'done');await page.waitForTimeout(170);const audio=await summarize(id);assert.match(audio.output,/score 10.*lives 2.*events hit,miss/);assert.ok(audio.nonzeroPCM>0&&audio.nonzeroAudio>0);assert.equal(await page.evaluate(()=>window.replayPCM()),false)
 id=await run(audioCase.reference,audioCase.inputs,false);await state(id,'done');await page.waitForTimeout(170);const silent=await summarize(id);assert.equal(silent.output,audio.output);assert.equal(silent.nonzeroPCM,0);assert.equal(silent.nonzeroAudio,0);console.log(JSON.stringify({audio,silent}))
 // Diagnostic uses the original teaching fixture to reach win, then lets the
 // same course loop continue with no extra fixture events; actual physical
 // pointer clicks are evaluated by original game code and visible pixels.
 const extended=winCase.reference.replace('while scenes is None or frame < min(len(scenes), 12):','while True:').replace('scene = scenes[frame] if scenes is not None else ""','scene = scenes[frame] if scenes is not None and frame < min(len(scenes), 12) else ""')
 assert.notEqual(extended,winCase.reference);assert(extended.length<=5000)
 id=await run(extended,winCase.inputs);await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.bricks===0&&window.frames.filter(x=>x.id===id).at(-1)?.retry.join(',')==='81,208,186,255',id)
 const win=await last(id);const box=await page.locator('canvas').boundingBox();const click=(x,y)=>page.mouse.click(box.x+x/640*box.width,box.y+y/360*box.height)
 await click(240,255);await page.waitForTimeout(200);const outside=await last(id);assert.equal(outside.bricks,0);assert.deepEqual(outside.retry,[81,208,186,255])
 await click(320,255);await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.bricks===8,id);const reset=await last(id);assert.notDeepEqual(reset.retry,[81,208,186,255]);console.log(JSON.stringify({actualPointer:{win,outside,reset},stopMs:await stop(id)}))
 id=await run('while True: pass');await state(id,'running');const heartbeat=await page.evaluate(()=>window.heartbeat);await page.waitForTimeout(180);const delta=await page.evaluate(h=>window.heartbeat-h,heartbeat);assert(delta>=3);const spinStop=await stop(id)
 id=await run(liveSource);await frame(id);assert.equal((await last(id)).x,320);await stop(id);console.log(JSON.stringify({spinStop,delta,cleanRestart:true}))
 assert.deepEqual(errors,[]);console.log(JSON.stringify({chrome:browser.version(),manifest,allPassed:true}))
}finally{if(browser)await browser.close();server.close()}
