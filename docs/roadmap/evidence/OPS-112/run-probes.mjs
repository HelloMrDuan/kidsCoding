// OPS-112 fixed diagnostic only; no arbitrary/student Python source accepted.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { createReadStream, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = new URL('../../../../', import.meta.url)
const require = createRequire(new URL('apps/web/package.json', root))
const { chromium } = require('playwright')
const candidate = process.env.PYODIDE_CANDIDATE_DIR
if (!candidate) throw Error('Set PYODIDE_CANDIDATE_DIR to the original Pyodide 0.29.4 full release assets')
const wheel = 'pygame_ce-2.5.6.dev2-cp313-cp313-pyemscripten_2025_0_wasm32.whl'
assert.equal(createHash('sha256').update(readFileSync(resolve(candidate,wheel))).digest('hex'), '1348d8ae83ccedf47836dff3a96666262f8679df81d5d3383f353f2b6d0b172c')
const candidateLock = JSON.parse(readFileSync(resolve(candidate,'pyodide-lock.json'),'utf8'))
assert.equal(candidateLock.info.python, '3.13.2')
assert.equal(candidateLock.packages['pygame-ce'].file_name, wheel)
const current = fileURLToPath(new URL('apps/web/public/python-create-runtime/',root))
const names = ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']
const routes = new Map()
for (const name of names) { routes.set(`/candidate/${name}`,resolve(candidate,name)); routes.set(`/transport/${name}`,resolve(current,name)) }
routes.set(`/candidate/${wheel}`,resolve(candidate,wheel))
for (const [route,name] of [['/candidate/parent.html','parent.html'],['/candidate/frame.html','frame.html'],['/transport/transport-parent.html','transport-parent.html'],['/transport/transport-frame.html','transport-frame.html']]) routes.set(route,fileURLToPath(new URL(name,import.meta.url)))
const server = createServer((req,res)=>{
 const path=req.url, file=routes.get(path)
 if(!file){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',path.endsWith('.html')?'text/html':path.endsWith('.js')?'text/javascript':path.endsWith('.wasm')?'application/wasm':'application/octet-stream')
 if(path.endsWith('parent.html')){const prefix=path.startsWith('/candidate/')?'/candidate/':'/transport/';res.end(readFileSync(file,'utf8').replace('src="/frame.html"',`src="${prefix}frame.html"`).replace('src="/transport-frame.html"',`src="${prefix}transport-frame.html"`).replace("fetch('/'+n)",`fetch('${prefix}'+n)`));return}
 createReadStream(file).on('error',()=>res.destroy()).pipe(res)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url=`http://127.0.0.1:${server.address().port}`
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 const page=await browser.newPage()
 page.on('console',m=>{if(['warning','error'].includes(m.type())) console.log('console',m.type(),m.text().slice(0,500))})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 console.log('Chrome',browser.version(),'candidate ABI',JSON.stringify(candidateLock.info))
 await page.goto(`${url}/candidate/parent.html`);await page.evaluate(()=>window.ready)
 assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')
 for(const mode of ['plain','pygame']){
  await page.evaluate(mode=>window.run(mode),mode)
  await page.waitForFunction(()=>window.receipts.some(x=>x.stage==='done'),{},{timeout:40000})
  const records=await page.evaluate(()=>window.receipts);console.log('CANDIDATE',mode,JSON.stringify(records))
  if(mode==='plain')assert.ok(records.some(x=>x.stage==='plain'&&x.detail===9))
  else assert.ok(records.some(x=>x.stage==='error'&&x.detail.stage==='import'),'Pinned candidate result changed; investigate before claiming compatibility')
 }
 await page.goto(`${url}/transport/transport-parent.html`);await page.evaluate(()=>window.ready)
 assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')
 const initialId=await page.evaluate(()=>window.start('pixel'))
 const waitFor=async(id,kind)=>{await page.waitForFunction(({id,kind})=>window.receipts.some(r=>r.id===id&&(r.kind===kind||r.kind==='ERROR')),{id,kind},{timeout:20000});assert.ok(await page.evaluate(({id,kind})=>window.receipts.some(r=>r.id===id&&r.kind===kind),{id,kind}),'Unexpected worker error')}
 await waitFor(initialId,'FRAME')
 const x=()=>page.evaluate(()=>window.pixelX())
 const step=async()=>{const before=await page.evaluate(()=>window.receipts.length);await page.evaluate(()=>window.step());await page.waitForFunction(before=>window.receipts.length>before,before);return x()}
 assert.equal(await x(),8)
 await page.locator('#stage').focus();await page.keyboard.down('ArrowRight');assert.equal(await step(),10);assert.equal(await step(),12)
 await page.locator('#outside').focus();assert.equal(await step(),12);await page.locator('#stage').focus();assert.equal(await step(),12)
 await page.keyboard.up('ArrowRight');await page.keyboard.down('ArrowLeft');assert.equal(await step(),10);await page.keyboard.up('ArrowLeft');assert.equal(await step(),10)
 console.log('CURRENT 0.27.7 fixed Python framebuffer pixels: 8→10→12; blur/refocus 12→12; fresh left 10; keyup stable')
 const spin=await page.evaluate(()=>window.start('spin'));await waitFor(spin,'RUNNING');const h0=await page.evaluate(()=>window.heartbeat);await page.waitForTimeout(150);const h1=await page.evaluate(()=>window.heartbeat);assert.ok(h1>h0)
 await page.locator('#stop').click();await waitFor(spin,'STOPPED');const fresh=await page.evaluate(()=>window.start('pixel'));await waitFor(fresh,'FRAME');assert.equal(await x(),8)
 console.log('CURRENT non-cooperative fixed Python stopped, host heartbeat delta',h1-h0,'fresh frame x',await x(),'ids',initialId,spin,fresh)
 await page.locator('#stop').click();await waitFor(fresh,'STOPPED');assert.deepEqual(errors,[])
 console.log('PASS strict-CSP fixed Python frame/stop/restart. Official newer Pygame candidate blocked. No Pygame classroom readiness claim.')
}finally{if(browser)await browser.close();server.close()}
