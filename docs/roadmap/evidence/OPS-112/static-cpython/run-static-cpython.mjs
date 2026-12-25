// Fixed trusted CPython built-in SDL diagnostic; no arbitrary Python source.
import assert from 'node:assert/strict'
import { createReadStream, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const repo=new URL('../../../../../',import.meta.url)
const require=createRequire(new URL('apps/web/package.json',repo))
const {chromium}=require('playwright')
const out=process.env.OUT_DIR
if(!out)throw Error('Set OUT_DIR to fixed local CPython+SDL build')
const receipts=process.env.PROBE_RECEIPT_DIR
if(receipts)mkdirSync(receipts,{recursive:true})
const assets=new Map([['parent.html',fileURLToPath(new URL('parent.html',import.meta.url))],['frame.html',fileURLToPath(new URL('frame.html',import.meta.url))],...['cpython-sdl.js','cpython-sdl.wasm','python313.zip'].map(n=>[n,resolve(out,n)])])
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!assets.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(assets.get(n)).on('error',()=>res.destroy()).pipe(res)});server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 const page=await browser.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.evaluate(()=>window.ready);assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');console.log('Chrome',browser.version())
 const initial=await page.evaluate(()=>window.start('surface'));await page.waitForFunction(id=>window.receipts.some(r=>r.id===id&&['FRAME','ERROR'].includes(r.kind)),initial,{timeout:20000});const init=await page.evaluate(()=>window.receipts);console.log('INIT',JSON.stringify(init));assert.ok(init.some(r=>r.kind==='STDOUT'&&r.detail.includes('CPython static built-in SDL import/dummy window OK')));assert.ok(init.some(r=>r.kind==='BOOTSTRAP'&&r.detail===0))
 const x=()=>page.evaluate(()=>window.x());const step=async()=>{const before=await page.evaluate(()=>window.receipts.length);await page.evaluate(()=>window.step());await page.waitForFunction(before=>window.receipts.length>before,before);return x()};assert.equal(await x(),8);await page.locator('canvas').focus();await page.keyboard.down('ArrowRight');assert.equal(await step(),10);assert.equal(await step(),12);await page.locator('#outside').focus();assert.equal(await step(),12);await page.locator('canvas').focus();assert.equal(await step(),12);await page.keyboard.up('ArrowRight');await page.keyboard.down('ArrowLeft');assert.equal(await step(),10);await page.keyboard.up('ArrowLeft');assert.equal(await step(),10);console.log('Actual statically embedded CPython executes SDL built-in module x8→10→12, blur/refocus12→12, fresh left10, keyup10');if(receipts)await page.locator('canvas').screenshot({path:resolve(receipts,'cpython-sdl.png')});await page.locator('#stop').click();await page.waitForFunction(id=>window.receipts.some(r=>r.id===id&&r.kind==='STOPPED'),initial);assert.deepEqual(errors,[])
 console.log('PASS stock CPython static built-in + SDL true frame in strict opaque Worker; _kc_sdlproof is not pygame.')
}finally{if(browser)await browser.close();server.close()}
