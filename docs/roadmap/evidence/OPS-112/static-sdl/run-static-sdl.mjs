// OPS-112 statically compiled SDL fixed diagnostic only; no user code source.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createReadStream, readFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const repo = new URL('../../../../../', import.meta.url)
const require = createRequire(new URL('apps/web/package.json', repo))
const { chromium } = require('playwright')
const build = process.env.OUT_DIR
if(!build) throw Error('Set OUT_DIR to the fixed local SDL builds')
const receipts = process.env.PROBE_RECEIPT_DIR
if(receipts) mkdirSync(receipts,{recursive:true})
const routes = new Map()
for(const variant of ['surface','dummy']){
 for(const name of ['parent.html','frame.html'])routes.set(`/${variant}/${name}`,fileURLToPath(new URL(name,import.meta.url)))
 const file=variant==='surface'?'sdl-probe':'sdl-window'
 for(const ext of ['js','wasm'])routes.set(`/${variant}/sdl-probe.${ext}`,resolve(build,`${file}.${ext}`))
}
const server=createServer((req,res)=>{const path=req.url,file=routes.get(path);if(!file){res.writeHead(404);res.end();return}res.setHeader('Content-Type',path.endsWith('.html')?'text/html':path.endsWith('.js')?'text/javascript':'application/wasm');if(path.endsWith('parent.html')){const prefix=path.startsWith('/surface/')?'/surface/':'/dummy/';res.end(readFileSync(file,'utf8').replace('src="/frame.html"',`src="${prefix}frame.html"`));return}createReadStream(file).on('error',()=>res.destroy()).pipe(res)});server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});console.log('Chrome',browser.version())
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message))
 for(const variant of ['surface','dummy']){
  await page.goto(`http://127.0.0.1:${server.address().port}/${variant}/parent.html`);await page.evaluate(()=>window.ready);assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')
  const id=await page.evaluate(()=>window.start('surface'));await page.waitForFunction(id=>window.receipts.some(r=>r.id===id&&['FRAME','ERROR'].includes(r.kind)),id,{timeout:20000});const init=await page.evaluate(()=>window.receipts);console.log('INIT',variant,JSON.stringify(init));assert.ok(init.some(r=>r.kind==='VERSION'&&r.detail===23200));if(variant==='dummy')assert.ok(init.some(r=>r.kind==='CURRENT_DRIVER'&&r.detail==='dummy'))
  const x=()=>page.evaluate(()=>window.x());const step=async()=>{const before=await page.evaluate(()=>window.receipts.length);await page.evaluate(()=>window.step());await page.waitForFunction(before=>window.receipts.length>before,before);return x()};assert.equal(await x(),8);await page.locator('canvas').focus();await page.keyboard.down('ArrowRight');assert.equal(await step(),10);assert.equal(await step(),12);await page.locator('#outside').focus();assert.equal(await step(),12);await page.locator('canvas').focus();assert.equal(await step(),12);await page.keyboard.up('ArrowRight');await page.keyboard.down('ArrowLeft');assert.equal(await step(),10);await page.keyboard.up('ArrowLeft');assert.equal(await step(),10);console.log('SDL pixels',variant,'x8→10→12; blur 12→12; fresh left10; keyup10');if(receipts)await page.locator('canvas').screenshot({path:resolve(receipts,`${variant}.png`)});await page.locator('#stop').click();await page.waitForFunction(id=>window.receipts.some(r=>r.id===id&&r.kind==='STOPPED'),id)
  if(variant==='surface'){const vid=await page.evaluate(()=>window.start('video'));await page.waitForFunction(id=>window.receipts.some(r=>r.id===id&&r.kind==='DONE'),vid,{timeout:20000});const negative=await page.evaluate(id=>window.receipts.filter(r=>r.id===id),vid);console.log('DEFAULT VIDEO NEGATIVE',JSON.stringify(negative));assert.ok(negative.some(r=>r.kind==='ERROR'&&r.detail.stage==='video_init'));await page.locator('#stop').click()}
 }
 assert.deepEqual(errors,[]);console.log('PASS static SDL software surface and configured upstream dummy window framebuffer in strict opaque worker. CPython/Pygame integration remains unverified.')
}finally{if(browser)await browser.close();server.close()}
