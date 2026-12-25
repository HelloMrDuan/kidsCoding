import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createReadStream,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const repo=new URL('../../../../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',repo))
const {chromium}=require('playwright')
const out=process.env.OUT_DIR,stdlib=process.env.PYTHON_STDLIB_ZIP,sfx=process.env.SFX_DIR
if(!out||!stdlib||!sfx)throw Error('Missing fixed diagnostic inputs')
const hashes={'hit.wav':'2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc','miss.wav':'a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56'}
for(const [name,hash] of Object.entries(hashes))assert.equal(createHash('sha256').update(readFileSync(resolve(sfx,name))).digest('hex'),hash)
const assets=new Map([['parent.html',fileURLToPath(new URL('parent.html',import.meta.url))],['frame.html',fileURLToPath(new URL('frame.html',import.meta.url))],...['static-pygame.js','static-pygame.wasm','pygame-pure.zip'].map(n=>[n,resolve(out,n)]),['python313.zip',stdlib],...Object.keys(hashes).map(n=>[n,resolve(sfx,n)])])
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!assets.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(assets.get(n)).on('error',()=>res.destroy()).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.evaluate(()=>window.ready)
 assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')
 await page.locator('#unlock').click();await page.waitForFunction(()=>window.contextReady)
 console.log('Chrome',browser.version(),'actual WebAudio sample rate',await page.evaluate(()=>window.actualRate))
 const records=()=>page.evaluate(()=>window.records)
 const reports=[]
 for(const [name,mode] of [['hit',0],['miss',1],['both',2],['missing',3],['restored',2]]){
  const id=await page.evaluate(mode=>window.start(mode),mode)
  await page.waitForFunction(id=>window.records.some(r=>r.id===id&&['DONE','ERROR'].includes(r.kind)),id,{timeout:30000})
  await page.waitForTimeout(300)
  const r=(await records()).filter(r=>r.id===id);console.log(name,'RECORDS',JSON.stringify(r))
  assert.ok(!r.some(r=>r.kind==='ERROR'))
  const done=r.find(r=>r.kind==='DONE').detail
  const output=r.filter(r=>r.kind==='STDOUT'&&r.detail.includes(' | events ')).at(-1)?.detail
  const host=await page.evaluate(()=>window.stats())
  const samples=await page.evaluate(id=>window.audioSamples.filter(v=>v.id===id&&v.peak>0),id)
  const peak=samples.length?Math.max(...samples.map(v=>v.peak)):0
  const result={name,done,output,host,monitorBlocks:samples.length,monitorPeak:peak}
  console.log('AUDIO_RESULT',JSON.stringify(result))
  assert.equal(done.result,1);assert.equal(done.opens,1);assert.equal(done.closes,1);assert.ok(done.pumps>0);assert.equal(host.seq,done.blocks);assert.equal(done.dropped,0);assert.equal(host.dropped,0);assert.ok(host.maxAhead<=0.132);assert.ok(host.maxNodes<=16)
  assert.ok(output)
  if(mode===3){assert.equal(done.nonzero,0);assert.equal(host.nonzero,0);assert.equal(samples.length,0)}
  else{assert.ok(done.nonzero>0);assert.ok(host.nonzero>0);assert.ok(samples.length>0);assert.equal(host.nonzero,done.nonzero);assert.equal(host.peak,done.peak)}
  reports.push(result)
 }
 assert.match(reports[0].output,/score 10.*events hit$/)
 assert.match(reports[1].output,/lives 2.*events miss$/)
 assert.equal(reports[2].output,reports[3].output);assert.equal(reports[2].output,reports[4].output)
 const id=await page.evaluate(()=>window.start(2))
 await page.waitForFunction(id=>window.audioSamples.some(x=>x.id===id&&x.peak>0),id,{timeout:30000})
 await page.evaluate(()=>window.delayNext());await page.waitForFunction(id=>window.records.some(r=>r.id===id&&r.kind==='HELD_PCM'),id,{timeout:1000});
 await page.locator('#stop').click();await page.waitForFunction(id=>window.records.some(r=>r.id===id&&r.kind==='STOPPED'),id)
 const stopAt=await page.evaluate(()=>window.stoppedAt)
 const heldSeq=(await records()).find(r=>r.id===id&&r.kind==='HELD_PCM').detail
 await page.waitForTimeout(350)
 const later=await page.evaluate(({id,t})=>window.audioSamples.filter(x=>x.id===id&&x.t>=t+100),{id,t:stopAt})
 assert.ok(later.length>0);assert.equal(later.filter(x=>x.peak>0).length,0)
 assert.equal((await page.evaluate(()=>window.stats())).activeNodes,0);assert.ok(await page.evaluate(({id,t,seq})=>window.rejected.some(r=>r.id===id&&r.seq===seq&&r.t>t),{id,t:stopAt,seq:heldSeq}))
 const stopped=(await records()).find(r=>r.id===id&&r.kind==='STOPPED')
 console.log('STOP',JSON.stringify({stopMs:stopped.t-stopAt,post100msBlocks:later.length,post100msNonzero:0,heldSeq,exactHeldRejectedAfterStop:true,lateRejected:await page.evaluate(()=>window.staleRejected)}))
 const restarted=await page.evaluate(()=>window.start(0));await page.waitForFunction(id=>window.records.some(r=>r.id===id&&r.kind==='DONE'),restarted,{timeout:30000})
 await page.waitForTimeout(250)
 assert.ok(await page.evaluate(id=>window.audioSamples.some(x=>x.id===id&&x.peak>0),restarted));assert.equal(await page.evaluate(({id,t})=>window.scheduled.filter(x=>x.id===id&&x.t>=t).length,{id,t:stopAt}),0);console.log('RESTART',JSON.stringify({newId:restarted,oldId:id,oldAudioScheduledAfterStop:0,lateRejected:await page.evaluate(()=>window.staleRejected)}))
 assert.deepEqual(errors,[])
 console.log('PASS real SDL_mixer callbacks and post-gain WebAudio digital monitor, strict Worker; fixed original course, no device-listening claim.')
}finally{if(browser)await browser.close();server.close()}
