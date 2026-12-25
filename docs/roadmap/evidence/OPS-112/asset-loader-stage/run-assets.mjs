import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync,createReadStream,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const require=createRequire(resolve(process.env.CODE_REPO,'apps/web/package.json'))
const {chromium}=require('playwright')
const out=process.env.RUNTIME_OUT
const candidates={js:resolve(out,'static-pygame.js'),wasm:resolve(out,'static-pygame.wasm'),stdlib:process.env.PYTHON_STDLIB_ZIP,pygame:resolve(out,'pygame-pure.zip')}
const fixedNames={js:'static-pygame.js',wasm:'static-pygame.wasm',stdlib:'python313.zip',pygame:'pygame-pure.zip'}
const manifest=Object.fromEntries(Object.entries(candidates).map(([key,path])=>[key,{bytes:statSync(path).size,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')}]))
assert.equal(manifest.wasm.sha256,'e43120c2a0322fad74f3e516ff319b4622d3f58f4acec91b854b06dfb2225ad9')
assert.equal(manifest.js.sha256,'8e06ba7d62184fd95e82354d48b424bcb6c2cd1e8d3398ab0e375967f018f319')
const files=new Map([...['frame.html','pygame-runtime-protocol.js','pygame-runtime-inputs.js','pygame-runtime-assets.js','pygame-run-controller.js','pygame-audio-sink.js'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),...Object.entries(candidates).map(([key,path])=>['pygame-classroom-runtime/v1/'+fixedNames[key],path])])
const parent=readFileSync(fileURLToPath(new URL('parent.html',import.meta.url)),'utf8').replace('/* TEST_TRUSTED_MANIFEST */',JSON.stringify(manifest))
let mode='wrong', requests=[], delayedClosed=false
const server=createServer((req,res)=>{
 const name=req.url==='/'?'parent.html':req.url.slice(1)
 if(name==='parent.html'){res.setHeader('Content-Type','text/html');res.end(parent);return}
 if(!files.has(name)){res.writeHead(404);res.end();return}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type',name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream')
 if(name.startsWith('pygame-classroom-runtime/')){
  requests.push({name,mode})
  if(name.endsWith('.wasm')&&mode==='wrong'){
   const bytes=readFileSync(files.get(name));bytes[0]^=1;res.end(bytes);return
  }
  if(name.endsWith('.wasm')&&mode==='delay'){
   const timer=setTimeout(()=>createReadStream(files.get(name)).on('error',()=>res.destroy()).pipe(res),1600)
   res.on('close',()=>{if(!res.writableFinished){delayedClosed=true;clearTimeout(timer)}})
   return
  }
 }
 createReadStream(files.get(name)).on('error',()=>res.destroy()).pipe(res)
})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 const page=await browser.newPage(),err=[];page.on('pageerror',e=>err.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.ready)
 const run=async()=>{await page.locator('#run').click();return page.evaluate(()=>window.started)}
 const state=async(id,phase)=>{await page.waitForFunction(({id,phase})=>window.states.some(x=>x.id===id&&x.phase===phase),{id,phase},{timeout:30000});return page.evaluate(({id,phase})=>window.states.find(x=>x.id===id&&x.phase===phase),{id,phase})}
 const sent=id=>page.evaluate(id=>window.sent.filter(x=>x.id===id&&x.kind==='INIT').length,id)
 let id=await run();const wrong=await state(id,'error');assert.equal(await sent(id),0);assert.equal(wrong.reason,'assets')
 console.log('SHA_REJECTED',JSON.stringify({id,reason:wrong.reason,init:0,manifest}))
 mode='delay';id=await run();await page.waitForTimeout(150);await page.locator('#stop').click();assert.equal((await state(id,'stopped')).reason,'cancelled');assert.equal(await sent(id),0)
 await page.waitForTimeout(180);assert.equal(delayedClosed,true)
 console.log('CANCELLED_REAL_FETCH',JSON.stringify({id,init:0,serverObservedClose:delayedClosed}))
 mode='ok';id=await run();await state(id,'done');assert.equal(await sent(id),1)
 let actual=await page.evaluate(id=>({output:window.output.filter(v=>v.id===id).map(v=>v.text).join(''),pixel:window.frames.find(v=>v.id===id)?.pixel}),id)
 assert.match(actual.output,/verified assets/);assert.deepEqual(actual.pixel,[20,50,90,255])
 const count=requests.length;const again=await run();await state(again,'done');assert.equal(await sent(again),1);assert.equal(requests.length,count)
 console.log('REAL_RECOVERY_CACHED',JSON.stringify({id,actual,again,assetRequestsBefore:count,assetRequestsAfter:requests.length,chrome:browser.version()}))
 assert.deepEqual(err,[])
}finally{if(browser)await browser.close();server.close()}
