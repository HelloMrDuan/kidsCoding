import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createReadStream,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const repo=new URL('file://' + resolve(process.env.CODE_REPO) + '/'),require=createRequire(new URL('apps/web/package.json',repo))
const {chromium}=require('playwright')
const out=process.env.OUT_DIR,stdlib=process.env.PYTHON_STDLIB_ZIP,sfx=process.env.SFX_DIR
if(!out||!stdlib||!sfx)throw Error('Missing fixed diagnostic inputs')
const hashes={'hit.wav':'2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc','miss.wav':'a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56'}
for(const [name,hash] of Object.entries(hashes))assert.equal(createHash('sha256').update(readFileSync(resolve(sfx,name))).digest('hex'),hash)
const assets=new Map([['pygame-audio-sink.js',fileURLToPath(new URL('pygame-audio-sink.js',import.meta.url))],['pygame-runtime-protocol.js',fileURLToPath(new URL('pygame-runtime-protocol.js',import.meta.url))],['parent.html',fileURLToPath(new URL('parent.html',import.meta.url))],['frame.html',fileURLToPath(new URL('frame.html',import.meta.url))],...['static-pygame.js','static-pygame.wasm','pygame-pure.zip'].map(n=>[n,resolve(out,n)]),['python313.zip',stdlib],...Object.keys(hashes).map(n=>[n,resolve(sfx,n)])])
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!assets.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(assets.get(n)).on('error',()=>res.destroy()).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.evaluate(()=>window.ready)
 assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')

 const results=[]
 async function run(name,mode,blocked=false){
  await page.evaluate(({mode,blocked})=>{window.mode=mode;window.blocked=blocked},{mode,blocked})
  await page.locator('#run').click()
  const id=await page.evaluate(()=>window.started)
  await page.waitForFunction(id=>window.records.some(r=>r.id===id&&['DONE','ERROR'].includes(r.kind)),id,{timeout:30000})
  await page.waitForTimeout(250)
  const result=await page.evaluate(id=>({id,records:window.records.filter(r=>r.id===id),stats:window.stats(),blocks:window.audioSamples.filter(x=>x.id===id&&x.peak>0).length,gesture:window.gesture,assetStart:window.assetStart}),id)
  assert.ok(!result.records.some(r=>r.kind==='ERROR'))
  const done=result.records.find(r=>r.kind==='DONE').detail
  const output=result.records.filter(r=>r.kind==='STDOUT'&&r.detail.includes(' | events ')).at(-1)?.detail
  assert.equal(done.result,1);assert.equal(result.stats.seq,done.blocks);assert.equal(result.stats.nonzero,done.nonzero);assert.ok(result.stats.maxNodes<=8)
  assert.equal(result.stats.activeNodes,0)
  assert.ok(output)
  const summary={name,id,done,output,host:result.stats,monitorBlocks:result.blocks,gesture:result.gesture,assetStart:result.assetStart}
  console.log('AUDIO',JSON.stringify(summary));results.push(summary)
  return summary
 }
 // First real Run click has no preceding unlock button and waits for cold assets.
 const hit=await run('first-hit',0)
 assert.ok(hit.monitorBlocks>0);assert.equal(hit.gesture[0].gesture,true);assert.ok(hit.gesture[0].t<=hit.assetStart);assert.ok([44100,48000].includes(hit.host.rate))
 const miss=await run('miss',1);assert.ok(miss.monitorBlocks>0)
 const both=await run('both',2);assert.ok(both.monitorBlocks>0)
 const missing=await run('missing',3);assert.equal(missing.monitorBlocks,0);assert.equal(missing.output,both.output)
 // Simulated unavailable audio factory on a fresh browser page. Real course
 // keeps running and acknowledges all PCM, and the next Run gesture retries.
 const oldPage=page
 const blockedPage=await browser.newPage()
 await blockedPage.goto('http://127.0.0.1:'+server.address().port+'/');await blockedPage.evaluate(()=>window.ready)
 await blockedPage.evaluate(()=>{window.blocked=true;window.mode=2;window.force48=true})
 await blockedPage.locator('#run').click()
 await blockedPage.waitForFunction(()=>window.records.some(r=>r.kind==='DONE'),null,{timeout:30000})
 const silent=await blockedPage.evaluate(()=>({records:window.records,stats:window.stats(),gesture:window.gesture,scheduled:window.scheduled.length}))
 const silentOutput=silent.records.filter(r=>r.kind==='STDOUT'&&r.detail.includes(' | events ')).at(-1)?.detail
 assert.equal(silentOutput,both.output);assert.equal(silent.scheduled,0);assert.ok(silent.stats.dropped>0)
 await blockedPage.evaluate(()=>window.blocked=false);await blockedPage.locator('#run').click()
 await blockedPage.waitForFunction(()=>window.records.some(r=>r.id===2&&r.kind==='DONE'),null,{timeout:30000})
 assert.ok(await blockedPage.evaluate(()=>window.actualRate===48000&&window.audioSamples.some(x=>x.id===2&&x.peak>0)))
 console.log('SILENT_RECOVERY',JSON.stringify({output:silentOutput,stats:silent.stats,gesture:await blockedPage.evaluate(()=>window.gesture),recovered:true}))
 await blockedPage.close()
 await oldPage.evaluate(()=>window.mode=2);await oldPage.locator('#run').click()
 const stopId=await oldPage.evaluate(()=>window.started)
 await oldPage.waitForFunction(id=>window.audioSamples.some(x=>x.id===id&&x.peak>0),stopId,{timeout:30000})
 await oldPage.evaluate(()=>window.delayNext());await oldPage.waitForFunction(id=>window.records.some(r=>r.id===id&&r.kind==='HELD_PCM'),stopId)
 await oldPage.locator('#stop').click();await oldPage.waitForFunction(id=>window.records.some(r=>r.id===id&&r.kind==='STOPPED'),stopId)
 await oldPage.waitForTimeout(350)
 const stopped=await oldPage.evaluate(id=>({stoppedAt:window.stoppedAt,records:window.records.filter(x=>x.id===id),samples:window.audioSamples.filter(x=>x.id===id&&x.t>window.stoppedAt+100),rejected:window.rejected.filter(x=>x.id===id&&x.t>window.stoppedAt),scheduled:window.scheduled.filter(x=>x.id===id&&x.t>window.stoppedAt),stats:window.stats()}),stopId)
 assert.ok(stopped.samples.length>0);assert.equal(stopped.samples.filter(x=>x.peak>0).length,0);assert.equal(stopped.scheduled.length,0);assert.ok(stopped.rejected.length>0);assert.equal(stopped.stats.activeNodes,0)
 console.log('STOP',JSON.stringify({id:stopId,post100msBlocks:stopped.samples.length,nonzero:0,rejected:stopped.rejected,stopMs:stopped.records.find(x=>x.kind==='STOPPED').t-stopped.stoppedAt}))
 const restart=await run('restart',0);assert.ok(restart.monitorBlocks>0)
 await oldPage.evaluate(()=>window.dispose());assert.equal(await oldPage.evaluate(()=>window.stats().activeNodes),0)
 assert.deepEqual(errors,[])
 console.log('PASS real Run click, default audio and forced 48k WebAudio, fixed Pygame source, silent recovery, Stop and restart')
}finally{if(browser)await browser.close();server.close()}
