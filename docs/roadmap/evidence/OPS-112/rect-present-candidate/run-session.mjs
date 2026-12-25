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
const candidates={js:resolve(out,'static-pygame.js'),wasm:resolve(out,'static-pygame.wasm'),stdlib:process.env.PYTHON_STDLIB_ZIP,pygame:resolve(out,'pygame-pure.zip'),hit:resolve(process.env.SFX_DIR,'hit.wav'),miss:resolve(process.env.SFX_DIR,'miss.wav')}
const fixedNames={js:'static-pygame.js',wasm:'static-pygame.wasm',stdlib:'python313.zip',pygame:'pygame-pure.zip',hit:'hit.wav',miss:'miss.wav'}
const manifest=Object.fromEntries(Object.entries(candidates).map(([key,path])=>[key,{bytes:statSync(path).size,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')}]))
assert.equal(manifest.wasm.sha256,'e516cea0caecc36989e0494476537752d513840dd98d685aeccddec560d79a30')
const files=new Map([...['frame.html','pygame-runtime-protocol.js','pygame-runtime-inputs.js','pygame-runtime-assets.js','pygame-run-controller.js','pygame-audio-sink.js','pygame-classroom-session.js'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),...Object.entries(candidates).map(([key,path])=>['pygame-classroom-runtime/v1/'+fixedNames[key],path])])
const parent=readFileSync(fileURLToPath(new URL('session-parent.html',import.meta.url)),'utf8').replace('/* TEST_TRUSTED_MANIFEST */',JSON.stringify(manifest))
const server=createServer((req,res)=>{
 const name=req.url==='/'?'parent.html':req.url.slice(1)
 if(name==='parent.html'){res.setHeader('Content-Type','text/html');res.end(parent);return}
 if(!files.has(name)){res.writeHead(404);res.end();return}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type',name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream')
 createReadStream(files.get(name)).on('error',()=>res.destroy()).pipe(res)
})
server.listen(0,'127.0.0.1');await once(server,'listening')
const cases=JSON.parse(readFileSync(process.env.CASES_JSON,'utf8'))
const groups=Object.values(Object.groupBy(cases,c=>c.id+'/'+c.gate))
assert.equal(groups.length,28)
let browser
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE})
 async function setup(){
  const page=await browser.newPage(),err=[];page.on('pageerror',e=>err.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.ready)
  return {page,err}
 }
 async function run(page,source,fixtures,mode='check'){
  const previous=await page.evaluate(()=>window.results.length)
  await page.evaluate(({source,fixtures,mode})=>Object.assign(window,{source,fixtures,mode}),{source,fixtures,mode})
  await page.locator('#run').click()
  await page.waitForFunction(i=>window.results.length>i,previous,{timeout:60000})
  const result=await page.evaluate(i=>window.results[i],previous)
  assert.equal(await page.locator('iframe').count(),0)
  return result
 }
 const norm=s=>s.replaceAll('\r\n','\n').trim()
 const reports=await Promise.all([0,1].map(async slot=>{
  const {page,err}=await setup();let total=0,negative=0
  for(const group of groups.filter((_,i)=>i%2===slot)){
   assert(group.every(c=>c.reference===group[0].reference&&c.starter===group[0].starter))
   const inputs=group.map(c=>c.inputs)
   const r=await run(page,group[0].reference,inputs)
   const n=await run(page,group[0].starter,inputs)
   assert.equal(r.result,'done');assert.equal(n.result,'done')
   assert.equal(r.cases.length,group.length);assert.equal(n.cases.length,group.length)
   assert(r.cases.every((x,i)=>!x.error&&norm(x.output)===norm(group[i].expected)))
   assert(n.cases.some((x,i)=>x.error||norm(x.output)!==norm(group[i].expected)))
   total+=group.length;negative++
   console.log(JSON.stringify({gate:group[0].id+'/'+group[0].gate,positive:r.cases.length,negative:true,pixels:r.cases.filter(x=>x.pixel).length}))
  }
  assert.deepEqual(err,[]);await page.close();return {total,negative}
 }))
 assert.equal(reports.reduce((n,r)=>n+r.total,0),64);assert.equal(reports.reduce((n,r)=>n+r.negative,0),28)
 const {page,err}=await setup()
 const sample=groups[0][0]
 const first=await run(page,sample.reference,[sample.inputs],'interactive')
 const changed=await run(page,sample.reference.replace('16, 32, 64','98, 76, 54'),[sample.inputs],'interactive')
 assert.deepEqual(first.cases[0].pixel,[16,32,64,255]);assert.deepEqual(changed.cases[0].pixel,[98,76,54,255])
 // actual scope retirement during a running non-cooperative student program
 await page.evaluate(()=>Object.assign(window,{source:'while True: pass',fixtures:[{},{}],mode:'check'}))
 await page.locator('#run').click();await page.waitForFunction(()=>window.states.some(s=>s.scope===1&&s.phase==='running'&&s.index===0)&&document.querySelectorAll('iframe').length===1)
 const count=await page.evaluate(()=>window.portsCreated)
 await page.locator('#switch').click();await page.waitForFunction(()=>window.results.at(-1).result==='stopped')
 assert.equal(await page.locator('iframe').count(),0);await page.waitForTimeout(250)
 assert.equal(await page.evaluate(()=>window.portsCreated),count)
 const recovered=await run(page,sample.reference,[sample.inputs],'interactive')
 assert.equal(recovered.scope,2);assert.deepEqual(recovered.cases[0].pixel,[16,32,64,255])
 await page.evaluate(()=>window.dropAck=true)
 const portBefore=await page.evaluate(()=>window.portsCreated)
 const lost=await run(page,sample.reference,[sample.inputs,sample.inputs],'check')
 assert.equal(lost.result,'error');assert.equal(lost.text,'最终画面确认超时');assert.equal(lost.cases,undefined)
 assert.equal(await page.evaluate(()=>window.portsCreated),portBefore+1)
 console.log(JSON.stringify({actualBatchTransportFailure:lost,opened:1}))
 await page.evaluate(()=>window.dropAck=false)
 const retry=await run(page,sample.reference,[sample.inputs],'interactive')
 assert.deepEqual(retry.cases[0].pixel,[16,32,64,255])
 assert.deepEqual(err,[]);await page.close()
 console.log(JSON.stringify({chrome:browser.version(),references:64,negativeGates:28,visualBefore:first.cases[0].pixel,visualAfter:changed.cases[0].pixel,scopeRetired:true,recovered:recovered.scope}))
}finally{if(browser)await browser.close();server.close()}
