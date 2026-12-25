// OPS-112 actual upstream pygame-ce statically linked fixed diagnostic.
// No arbitrary Python-source input. The test is NOT a product classroom runner.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createReadStream, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const repo=new URL('../../../../../../',import.meta.url)
const require=createRequire(new URL('apps/web/package.json',repo))
const {chromium}=require('playwright')
const out=process.env.OUT_DIR, stdlib=process.env.PYTHON_STDLIB_ZIP
if(!out||!stdlib)throw Error('Set OUT_DIR and PYTHON_STDLIB_ZIP to the fixed locally built artifacts')
const receipts=process.env.PROBE_RECEIPT_DIR
if(receipts)mkdirSync(receipts,{recursive:true})
const assets=new Map([['parent.html',fileURLToPath(new URL('parent.html',import.meta.url))],['frame.html',fileURLToPath(new URL('frame.html',import.meta.url))],...['static-pygame.js','static-pygame.wasm','pygame-pure.zip'].map(n=>[n,resolve(out,n)]),['python313.zip',stdlib]])
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!assets.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(assets.get(n)).on('error',()=>res.destroy()).pipe(res)});server.listen(0,'127.0.0.1');await once(server,'listening');let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.evaluate(()=>window.ready);assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');console.log('Chrome',browser.version())
 const id=await page.evaluate(()=>window.start('course'));
 await page.waitForFunction(id=>window.receipts.some(r=>r.id===id&&r.kind==='BOOTSTRAP'),id,{timeout:30000})
 for(let seq=1;seq<=3;seq++){
  const t=performance.now();
  await page.evaluate(seq=>window.ping(seq),seq);
  await page.waitForFunction(seq=>window.receipts.some(r=>r.kind==='PONG'&&r.detail===seq),seq,{timeout:3000});
  assert.ok(!(await page.evaluate(()=>window.receipts.some(r=>r.kind==='COURSE_RESULT'))),'expected active course execution');
  console.log('WORKER PING',seq,'ms',Math.round(performance.now()-t));
  await page.waitForTimeout(60);
 }
 try {
  await page.waitForFunction(id=>window.receipts.some(r=>r.id===id&&['COURSE_RESULT','ERROR'].includes(r.kind)),id,{timeout:120000})
 } finally {
  const records=await page.evaluate(()=>window.receipts);
  for(const r of records)console.log(r.kind,JSON.stringify(r.detail));
  await page.locator('#stop').click();
 }
 const records=await page.evaluate(()=>window.receipts);
 const result=records.find(r=>r.kind==='COURSE_RESULT');
 assert.ok(result,'Course suite failed before completion');
 assert.equal(result.detail,0);
 const summary=records.filter(r=>r.kind==='STDOUT').map(r=>{try{return JSON.parse(r.detail)}catch{return null}}).find(r=>r&&Number.isInteger(r.references))
 assert.ok(summary,'Missing fixture summary');
 console.log('COURSE SUMMARY',JSON.stringify(summary));
 assert.equal(summary.references,summary.total);
 assert.equal(summary.negative_gates,summary.gates);
 assert.deepEqual(errors,[]);
}finally{if(browser)await browser.close();server.close()}
