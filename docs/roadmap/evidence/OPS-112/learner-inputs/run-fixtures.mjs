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
const cases=JSON.parse(readFileSync(process.env.CASES_JSON,'utf8'))
assert.equal(cases.length,64)
assert.equal(new Set(cases.map(c=>c.id+'/'+c.gate)).size,28)
const files=new Map([...['parent.html','frame.html','pygame-runtime-protocol.js','pygame-audio-sink.js','pygame-runtime-inputs.js','pygame-run-controller.js','static-pygame.js','static-pygame.wasm','pygame-pure.zip'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),['python313.zip',process.env.PYTHON_STDLIB_ZIP]])
for(const [n,sha] of Object.entries({'hit.wav':'2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc','miss.wav':'a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56'})){const path=resolve(process.env.SFX_DIR,n);assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),sha);files.set(n,path)}
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!files.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(files.get(n)).on('error',()=>res.destroy()).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
const results=[]
const norm=s=>s.replaceAll('\r\n','\n').trim()
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});console.log(JSON.stringify({chrome:browser.version(),cases:cases.length,parallel:2}))
 const go=async (subset,slot)=>{
  const page=await browser.newPage({viewport:{width:960,height:600}});const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.ready)
  const run=async (source,inputs,audio)=>{
   const previous=await page.evaluate(()=>window.started??0)
   // Expected answer stays here in test process; only source + input data
   // and explicitly included local effect assets enter the trusted parent.
   await page.evaluate(({inputs,audio})=>{window.inputs=inputs;window.assetAudio=audio},{inputs,audio})
   await page.locator('#source').fill(source);await page.locator('#run').click()
   const id=await page.evaluate(()=>window.started??0)
   if(id<=previous)return {phase:'invalid',output:'',frames:0,nonzero:0}
   let terminal
   try{
    await page.waitForFunction(id=>window.states.some(s=>s.id===id&&['done','error','stopped'].includes(s.phase)),id,{timeout:15000})
    terminal=await page.evaluate(id=>window.states.find(s=>s.id===id&&['done','error','stopped'].includes(s.phase)),id)
   }catch{
    await page.locator('#stop').click();await page.waitForFunction(id=>window.states.some(s=>s.id===id&&s.phase==='stopped'),id,{timeout:3000})
    terminal={phase:'test-timeout'}
   }
   const result=await page.evaluate(id=>({output:window.stdout.filter(x=>x.id===id).map(x=>x.text).join(''),frames:window.frames.filter(x=>x.id===id).length,nonzero:window.audioSamples.filter(x=>x.id===id&&x.peak>0).length,iframeCount:document.querySelectorAll('iframe').length}),id)
   assert.equal(result.iframeCount,0)
   return {...terminal,output:norm(result.output),frames:result.frames,nonzero:result.nonzero}
  }
  // Verify the actual controller rejects unsupported root/global fields without creating a Worker.
  if(slot===0){
   const invalid=await run('print("should not start")',{expected:'teacher answer'},false);assert.equal(invalid.phase,'invalid')
   const valid=await run('print("recovered", frames)',{frames:12},false);assert.equal(valid.phase,'done');assert.equal(valid.output,'recovered 12')
   console.log(JSON.stringify({inputBoundary:'invalid rejected before run; valid recovered',invalid,valid}))
  }
  for(const c of subset){
   const start=Date.now(),audio=c.id==='P1-U3-L05'
   const r=await run(c.reference,c.inputs,audio)
   const n=await run(c.starter,c.inputs,audio)
   const expected=norm(c.expected)
   const pass=r.phase==='done'&&r.output===expected
   // A validation/setup/test-timeout does not count as educational error detection.
   const negative=(n.phase==='done'&&n.output!==expected)||n.phase==='error'&&n.reason==='runtime'
   const result={case:c.id+'/'+c.gate+'/'+c.index,pass,expected,reference:r,starter:n,starter_rejected:negative,elapsedMs:Date.now()-start}
   results.push(result);console.log(JSON.stringify(result))
  }
  await page.evaluate(()=>window.dispose());assert.deepEqual(pageErrors,[]);await page.close()
 }
 await Promise.all([go(cases.filter((_,i)=>i%2===0),0),go(cases.filter((_,i)=>i%2===1),1)])
 const groups=new Map()
 for(const r of results){const key=r.case.split('/').slice(0,2).join('/');groups.set(key,(groups.get(key)||false)||(r.pass&&r.starter_rejected))}
 const summary={references:results.filter(x=>x.pass).length,total:results.length,negative_gates:[...groups.values()].filter(Boolean).length,gates:groups.size,failures:results.filter(x=>!x.pass).map(x=>x.case),negative_group_failures:[...groups].filter(([,v])=>!v).map(([k])=>k),referenceFrames:results.reduce((n,r)=>n+r.reference.frames,0),nonzeroAudio:results.reduce((n,r)=>n+r.reference.nonzero,0)}
 console.log(JSON.stringify(summary))
 assert.equal(summary.references,64);assert.equal(summary.negative_gates,28)
}finally{if(browser)await browser.close();server.close()}
