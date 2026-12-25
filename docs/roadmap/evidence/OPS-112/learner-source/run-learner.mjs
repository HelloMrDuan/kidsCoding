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
let upgrades=0
server.on('upgrade',(req,socket)=>{upgrades++;socket.destroy()})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});console.log('Chrome',browser.version())
 const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.ready)
 const run=async(source, audio=false)=>{await page.evaluate(audio=>window.assetAudio=audio,audio);await page.locator('#source').fill(source);await page.locator('#run').click();return page.evaluate(()=>window.started)}
 const state=async(id,phase)=>{await page.waitForFunction(({id,phase})=>window.states.some(s=>s.id===id&&s.phase===phase),{id,phase},{timeout:30000});return page.evaluate(({id,phase})=>window.states.find(s=>s.id===id&&s.phase===phase),{id,phase})}
 const terminal=async(id)=>{await page.waitForFunction(id=>window.states.some(s=>s.id===id&&['done','error'].includes(s.phase)),id,{timeout:30000});return page.evaluate(id=>window.states.find(s=>s.id===id&&['done','error'].includes(s.phase)),id)}
 const stdout=id=>page.evaluate(id=>window.stdout.filter(x=>x.id===id).map(x=>x.text).join(''),id)
 const waitFrame=async id=>page.waitForFunction(id=>window.frames.some(v=>v.id===id),id,{timeout:30000})
 const last=id=>page.evaluate(id=>window.frames.filter(v=>v.id===id).at(-1),id)
 const stop=async id=>{await page.locator('#stop').click();const s=await state(id,'stopped');assert.equal(s.reason,'ack');return s.t-await page.evaluate(()=>window.stopAt)}
 // Real original U4 source loaded from text field and run in Worker.
 const liveSource=readFileSync(resolve(process.env.COURSE_DIR,'P1-U4-L06.py'),'utf8')
 let id=await run(liveSource);await waitFrame(id);assert.equal((await last(id)).x,320)
 await page.keyboard.press('Enter');await page.keyboard.down('ArrowRight');await page.waitForFunction(id=>window.frames.filter(x=>x.id===id).at(-1)?.x>328,id)
 const moved=await last(id);await page.keyboard.up('ArrowRight');await page.waitForTimeout(100);const parked=await last(id);await page.waitForTimeout(120);assert.equal((await last(id)).x,parked.x)
 console.log('ORIGINAL_LEARNER_SOURCE',JSON.stringify({id,initialX:320,moved:moved.x,parked:parked.x,stopMs:await stop(id)}))
 // New source is genuinely edited: actual pixels change by changing code text.
 const draw=rgb=>`import asyncio, pygame\npygame.init()\nscreen=pygame.display.set_mode((640,360))\nscreen.fill((${rgb}))\npygame.display.flip()\nprint("edited source")\nawait asyncio.sleep(0.5)\npygame.quit()`
 for(const [rgb,expected] of [['12,34,56',[12,34,56,255]],['98,76,54',[98,76,54,255]]]){
  id=await run(draw(rgb));await waitFrame(id);assert.deepEqual((await last(id)).pixel,expected);assert.equal((await terminal(id)).phase,'done');assert.match(await stdout(id),/edited source/)
  console.log('EDITED_PIXELS',JSON.stringify({id,pixel:(await last(id)).pixel,output:await stdout(id)}))
 }
 id=await run('print("plain Python")');assert.equal((await terminal(id)).phase,'done');assert.match(await stdout(id),/plain Python/)
 id=await run('if True print("broken")');const syntax=await terminal(id);assert.equal(syntax.phase,'error');assert.match(await stdout(id),/SyntaxError/);console.log('SYNTAX',JSON.stringify({phase:syntax.phase,output:await stdout(id)}))
 id=await run('try:\n    open("my-note.txt","w").write("test")\nexcept OSError:\n    print("read only")')
 const fs=await terminal(id);console.log('PRIVATE_FS',JSON.stringify({phase:fs.phase,output:await stdout(id)}));assert.equal(fs.phase,'done');assert.match(await stdout(id),/read only/)
 id=await run('print("x"*20000)');const outputLimit=await terminal(id);const out=await stdout(id);assert.equal(outputLimit.phase,'error');assert.ok(out.length<=16000);console.log('OUTPUT_LIMIT',JSON.stringify({phase:outputLimit.phase,characters:out.length,text:outputLimit.text}))
 // Fixed large allocation: WASM memory growth is disabled, recover after
 // MemoryError or runtime allocation abort; no host memory pressure test.
 id=await run('try:\n    data=bytearray(150*1024*1024)\n    print("unexpected allocation")\nexcept MemoryError:\n    print("memory limit")')
 const memory=await terminal(id),memoryOutput=await stdout(id)
 assert.ok(memory.phase==='error'||/memory limit/.test(memoryOutput));assert.ok(!/unexpected allocation/.test(memoryOutput))
 console.log('MEMORY_LIMIT',JSON.stringify({phase:memory.phase,output:memoryOutput,text:memory.text}))
 // Check only this local diagnostic server. The opaque Worker has connect-src
 // none, no user credentials or connected services. No actual upgrade allowed.
 id=await run('import socket\ntry:\n    s=socket.create_connection(("127.0.0.1",'+server.address().port+'),timeout=0.2)\n    print("unexpected network")\n    s.close()\nexcept OSError:\n    print("network unavailable")')
 const net=await terminal(id),netOutput=await stdout(id)
 console.log('LOCAL_NETWORK_OBSERVATION',JSON.stringify({phase:net.phase,output:netOutput,upgrades}));assert.ok(net.phase==='error'||/network unavailable/.test(netOutput));assert.equal(upgrades,0);assert.ok(!/unexpected network/.test(netOutput))
 console.log('LOCAL_NETWORK_NEGATIVE',JSON.stringify({phase:net.phase,output:netOutput,upgrades}))
 id=await run('while True:\n    pass');await state(id,'running');const h=await page.evaluate(()=>window.heartbeat);await page.waitForTimeout(180);const delta=await page.evaluate(h=>window.heartbeat-h,h);assert.ok(delta>=3)
 const cdp=await browser.newBrowserCDPSession(),workers=async()=> (await cdp.send('Target.getTargets')).targetInfos.filter(x=>x.type==='worker')
 const before=await workers();assert.equal(before.length,1)
 const stopMs=await stop(id);const wait=Date.now();while((await workers()).some(x=>x.targetId===before[0].targetId)&&Date.now()-wait<5000)await page.waitForTimeout(50)
 assert.ok(!(await workers()).some(x=>x.targetId===before[0].targetId));const retiredMs=Date.now()-wait
 const fresh=await run('print("fresh session")');assert.equal((await terminal(fresh)).phase,'done');assert.match(await stdout(fresh),/fresh session/)
 console.log('NONCOOPERATIVE_STOP',JSON.stringify({delta,stopMs,retiredMs,freshOutput:await stdout(fresh)}))
 assert.deepEqual(errors,[])
 console.log('PASS learner source is real data compiled only in isolated Worker; original source+edited source+error+readonly FS+output limit+hard stop/recovery. Development candidate, not production approval.')
}finally{if(browser)await browser.close();server.close()}
