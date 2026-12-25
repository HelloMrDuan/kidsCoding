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
assert.equal(manifest.wasm.sha256,'e43120c2a0322fad74f3e516ff319b4622d3f58f4acec91b854b06dfb2225ad9')
const files=new Map([...['frame.html','pygame-runtime-protocol.js','pygame-runtime-inputs.js','pygame-runtime-assets.js','pygame-run-controller.js','pygame-audio-sink.js','pygame-classroom-session.js'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),...Object.entries(candidates).map(([key,path])=>['pygame-classroom-runtime/v1/'+fixedNames[key],path])])
files.set('pygame-classroom-runtime/v1/frame.html',fileURLToPath(new URL('frame.html',import.meta.url)))
files.set('react-hook.js',fileURLToPath(new URL('react-hook.js',import.meta.url)))
const parent='<!doctype html><div id="root"></div><script>window.manifest='+JSON.stringify(manifest)+'</script><script src="/react-hook.js"></script>'
const server=createServer((req,res)=>{
 const name=req.url==='/'?'parent.html':req.url.slice(1)
 if(name==='parent.html'){res.setHeader('Content-Type','text/html');res.end(parent);return}
 if(!files.has(name)){res.writeHead(404);res.end();return}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type',name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream')
 createReadStream(files.get(name)).on('error',()=>res.destroy()).pipe(res)
})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE})
 const sample=JSON.parse(readFileSync(process.env.CASES_JSON,'utf8'))[0]
 for(const viewport of [{width:1440,height:900},{width:768,height:1024},{width:375,height:812}]){
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.locator('#run').waitFor()
  await page.waitForFunction(()=>!document.querySelector('#run').disabled)
  async function start(source,inputs){
   await page.evaluate(({source,inputs})=>Object.assign(window,{source,inputs}),{source,inputs})
   await page.locator('#run').click()
  }
  async function complete(source,inputs){
   const n=await page.evaluate(()=>window.runs.length)
   await start(source,inputs)
   await page.waitForFunction(n=>window.runs.length>n,n,{timeout:30000})
   assert.equal(await page.evaluate(()=>window.result.kind),'done')
   assert.equal(await page.locator('iframe').count(),0)
   return await page.locator('canvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(0,0,1,1).data))
  }
  const before=await complete(sample.reference,[sample.inputs])
  assert.deepEqual(before,[16,32,64,255])
  const after=await complete(sample.reference.replace('16, 32, 64','98, 76, 54'),[sample.inputs])
  assert.deepEqual(after,[98,76,54,255])
  await start('while True: pass',[{}])
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='running'&&document.querySelectorAll('iframe').length===1)
  await page.locator('#switch').click()
  await page.waitForFunction(()=>document.querySelector('#scope').textContent==='B'&&window.runs.at(-1).kind==='stopped')
  assert.equal(await page.locator('iframe').count(),0)
  assert.deepEqual(await page.locator('canvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(0,0,1,1).data)),[0,0,0,0])
  const recovered=await complete(sample.reference,[sample.inputs])
  assert.deepEqual(recovered,before);assert.deepEqual(errors,[])
  const rect=await page.locator('canvas').boundingBox()
  assert(rect.width<=viewport.width)
  console.log(JSON.stringify({viewport,canvasWidth:rect.width,before,after,scopeRetired:true,recovered,chrome:browser.version()}))
  await page.close()
 }
}finally{if(browser)await browser.close();server.close()}
