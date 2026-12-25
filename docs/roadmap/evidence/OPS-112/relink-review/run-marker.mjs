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
 const marker=process.env.MARKER_VALUE
 const probe=setup+'import pygame.base as base\nprint(getattr(base, "__kc_relink_probe__", -1))\ns.fill((230,20,30))\npygame.display.flip()\npygame.quit()'
 await run(probe);const t=await terminal()
 assert.equal(state(t).phase,'done');assert.deepEqual(frames(t).at(-1).a,red);assert.equal(stdout(t),marker+'\n');summarize('actual-relink-pygame-marker',t)
 assert.deepEqual(errors,[]);console.log(JSON.stringify({chrome:browser.version(),manifest,allPassed:true}))
}finally{if(browser)await browser.close();server.close()}
