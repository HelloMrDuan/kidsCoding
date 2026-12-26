import fs from 'node:fs';import assert from 'node:assert/strict';import crypto from 'node:crypto';import {createRequire} from 'node:module';
const root=new URL('.',import.meta.url).pathname,repo=root+'../kidsCoding-restored',require=createRequire(repo+'/apps/web/package.json'),{chromium}=require('playwright');
const manifest=JSON.parse(fs.readFileSync(root+'compiled/manifest.json','utf8')),worker=fs.readFileSync(root+'fixed-worker.js','utf8');
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});
let rows=[],requests=[];
try{
 const page=await browser.newPage();await page.route('**/*',route=>{requests.push(route.request().url());return route.abort()});
 await page.setContent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; worker-src blob:; script-src \'unsafe-inline\' \'wasm-unsafe-eval\' blob:; connect-src \'none\'"><title>Fixed local C++ WebAssembly spike</title>');
 for(const row of manifest.rows){
  const bytes=fs.readFileSync(root+'compiled/'+row.wasmFile);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.wasmSha256);
  const result=await page.evaluate(async ({worker,base64,cases})=>{
   const bytes=Uint8Array.from(atob(base64),x=>x.charCodeAt(0));const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}));const w=new Worker(url);
   try{return await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('Worker deadline')),10000);w.onmessage=e=>{clearTimeout(timer);resolve(e.data)};w.onerror=e=>{clearTimeout(timer);reject(Error(e.message))};w.postMessage({bytes,cases},[bytes.buffer])})}finally{w.terminate();URL.revokeObjectURL(url)}
  },{worker,base64:bytes.toString('base64'),cases:row.cases});
  assert.ok(!result.error,JSON.stringify(result));
  for(const r of result.results){assert.equal(r.actual,r.expected,JSON.stringify({sample:row.sample,...r}));assert.equal(r.stderr,'');assert.equal(r.exitCode,0);assert.ok(r.wasmMemoryBytes<=33554432)}
  assert.equal(result.results.length,row.cases.length);rows.push({...row,cases:result.results,imports:result.imports});console.log(row.unit,row.sample,result.results.length,'PASS');
 }
 assert.equal(rows.length,28);assert.equal(rows.reduce((n,r)=>n+r.cases.length,0),182);assert.deepEqual(requests,[]);
 fs.writeFileSync(root+'browser-receipt.json',JSON.stringify({browser:await browser.version(),scope:'trusted precompiled fixed source only; no learner compile or production classroom',totalSamples:28,totalCases:182,networkRequests:requests,rows},null,2)+'\n');console.log('PASS 28 fixed samples / 182 actual Chromium WebAssembly Worker cases, 0 external network requests');
}finally{await browser.close()}
