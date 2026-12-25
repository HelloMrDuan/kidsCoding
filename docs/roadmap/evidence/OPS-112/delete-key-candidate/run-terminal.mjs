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
const parent=readFileSync(fileURLToPath(new URL('terminal-parent.html',import.meta.url)),'utf8').replace('/* TEST_TRUSTED_MANIFEST */',JSON.stringify(manifest))
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(n==='parent.html'){res.setHeader('Content-Type','text/html');return res.end(parent)}if(!files.has(n)){res.writeHead(404);return res.end()}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(files.get(n)).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
const black=[0,0,0,255],red=[230,20,30,255],blue=[20,40,220,255],green=[10,220,40,255]
const setup='import pygame\npygame.init()\ns=pygame.display.set_mode((640,360))\n'
const single=setup+'s.fill((230,20,30))\npygame.display.flip()\npygame.quit()\nprint("finished")'
const two=setup+'import asyncio\ns.fill((230,20,30))\npygame.display.flip()\nawait asyncio.sleep(0.12)\ns.fill((20,40,220))\npygame.display.flip()\npygame.quit()\nprint("two done")'
const partial=setup+'s.fill((230,20,30))\npygame.display.flip()\ns.fill((20,40,220))\npygame.display.update(pygame.Rect(0,0,10,10))\npygame.quit()\nprint("partial")'
const firstpartial=setup+'s.fill((20,40,220))\npygame.display.update(pygame.Rect(0,0,10,10))\npygame.quit()'
const multi=setup+'from pygame import Window\nw=Window("second",size=(640,360))\nw.get_surface().fill((10,220,40))\ns.fill((230,20,30))\npygame.display.flip()\nw.flip()\npygame.quit()'
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE})
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.ready)
 const trace=()=>page.evaluate(()=>window.trace)
 const run=async(source,hold=false)=>{await page.evaluate(({source,hold})=>Object.assign(window,{source,hold,trace:[]}),{source,hold});await page.locator('#run').click()}
 const wait=async(kind,n=1)=>page.waitForFunction(([kind,n])=>window.trace.filter(x=>x.kind===kind).length>=n,[kind,n],{timeout:30000})
 const terminal=async()=>{await page.waitForFunction(()=>window.trace.some(x=>x.kind==='state'&&['done','error','stopped'].includes(x.phase)),null,{timeout:30000});const t=await trace();assert.equal(await page.locator('iframe').count(),0);return t}
 const frames=t=>t.filter(e=>e.kind==='frame'),state=t=>t.filter(e=>e.kind==='state').at(-1),stdout=t=>t.filter(e=>e.kind==='stdout').map(e=>e.text).join('')
 const summarize=(name,t)=>console.log(JSON.stringify({name,frames:frames(t),state:state(t),output:stdout(t),raw:t.filter(x=>['raw','held','testAck','destroy'].includes(x.kind))}))
 await run(single);let t=await terminal();assert.equal(state(t).phase,'done');assert.deepEqual(frames(t).at(-1).a,red);assert.equal(stdout(t),'finished\n');summarize('draw-and-quit',t)
 if(process.env.OLD_PARTIAL==='1'){await run(partial);t=await terminal();assert.deepEqual(frames(t).at(-1).b,blue);summarize('old-candidate-wrong-partial-pixels',t);process.exitCode=0;}else{
 await run(two,true);await wait('held');await page.waitForFunction(()=>window.trace.some(e=>e.kind==='stdout'&&e.text.includes('two done')))
 await page.evaluate(()=>window.ack('future'));await page.waitForTimeout(130)
 t=await trace();assert.equal(frames(t).length,1);assert(!t.some(e=>e.kind==='raw'&&e.what==='DONE'))
 await page.evaluate(()=>window.ack('right'));await wait('held',2);await page.evaluate(()=>window.ack('older'));await page.waitForTimeout(130)
 t=await trace();assert.equal(frames(t).length,2);assert(!t.some(e=>e.kind==='raw'&&e.what==='DONE'));assert.deepEqual(frames(t).at(-1).a,blue)
 await page.evaluate(()=>window.ack('right'));t=await terminal();assert.equal(state(t).phase,'done');assert(t.findLast(e=>e.kind==='testAck').t<t.find(e=>e.kind==='raw'&&e.what==='DONE').t);summarize('delayed-exact-ack-two-frames',t)
 await run(single,true);await wait('held');t=await terminal();assert.equal(state(t).phase,'error');assert(state(t).text.includes('最终画面确认超时'));assert.equal(state(t).reason,'transport');assert(!t.some(e=>e.kind==='raw'&&e.what==='DONE'));summarize('missing-ack-terminal-error',t)
 await run(single,true);await wait('held');await page.waitForFunction(()=>window.trace.some(e=>e.kind==='stdout'));await page.locator('#stop').click();t=await terminal();assert.equal(state(t).phase,'stopped');assert.equal(await page.evaluate(()=>window.replay()),false);summarize('stop-during-ending',t)
 await run('print("plain")');t=await terminal();assert.equal(state(t).phase,'done');assert.equal(frames(t).length,0);assert.equal(stdout(t),'plain\n');summarize('plain-no-frame',t)
 await run(partial);t=await terminal();assert.equal(state(t).phase,'done');assert.deepEqual(frames(t).at(-1).a,blue);assert.deepEqual(frames(t).at(-1).b,red);assert.deepEqual(frames(t).at(-1).c,red);summarize('partial-keeps-unpresented-unchanged',t)
 await run(firstpartial);t=await terminal();assert.equal(state(t).phase,'done');assert.deepEqual(frames(t).at(-1).a,blue);assert.deepEqual(frames(t).at(-1).b,black);summarize('first-partial-black-unpresented',t)
 await run('import pygame\npygame.init()\ns=pygame.display.set_mode((600,360))\ns.fill((230,20,30))\npygame.display.flip()\npygame.quit()\nprint("wrong size")');t=await terminal();assert.equal(state(t).phase,'done');assert.equal(frames(t).length,0);summarize('wrong-size-no-frame',t)
 await run(multi);t=await terminal();summarize('multi-window',t);assert.equal(state(t).phase,'error');assert(state(t).text.includes('画面超限或无法读取'))
 await run(single);t=await terminal();assert.equal(state(t).phase,'done');assert.deepEqual(frames(t).at(-1).a,red);summarize('fresh-recovery',t)
 }assert.deepEqual(errors,[]);console.log(JSON.stringify({chrome:browser.version(),manifest,allPassed:true}))
}finally{if(browser)await browser.close();server.close()}
