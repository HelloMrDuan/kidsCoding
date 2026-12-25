import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createReadStream, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const repo=new URL('../../../../../',import.meta.url), require=createRequire(new URL('apps/web/package.json',repo))
const { chromium }=require('playwright')
const out=process.env.OUT_DIR,stdlib=process.env.PYTHON_STDLIB_ZIP,receipt=process.env.PROBE_RECEIPT_DIR
if(!out||!stdlib)throw Error('Set local build and stdlib')
if(receipt)mkdirSync(receipt,{recursive:true})
const assets=new Map([['parent.html',fileURLToPath(new URL('parent.html',import.meta.url))],['frame.html',fileURLToPath(new URL('frame.html',import.meta.url))],...['static-pygame.js','static-pygame.wasm','pygame-pure.zip'].map(n=>[n,resolve(out,n)]),['python313.zip',stdlib]])
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!assets.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(assets.get(n)).on('error',()=>res.destroy()).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
const stats=xs=>{const a=xs.slice().sort((x,y)=>x-y);const rnd=x=>Math.round(x*10)/10;return {count:a.length,min:rnd(a[0]),median:rnd(a[Math.floor(a.length/2)]),p95:rnd(a[Math.min(a.length-1,Math.floor(a.length*.95))]),max:rnd(a.at(-1))}}
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});console.log('Chrome',browser.version())
 for(const [name,viewport] of [['desktop',{width:960,height:600}],['tablet-viewport',{width:768,height:1024}],['phone-viewport',{width:390,height:844}]]){
  const page=await browser.newPage({viewport})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.evaluate(()=>window.ready)
  assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')
  const waitFrame=async(id,condition,timeout=3000)=>await page.waitForFunction(({id,condition})=>{const v=window.views.filter(x=>x.id===id).at(-1);return v&&({started:v.x===320,moveRight:v.x>320,enemy:v.enemyPixels>0}[condition]??true)}, {id,condition},{timeout})
  const last=id=>page.evaluate(id=>window.views.filter(v=>v.id===id).at(-1),id)
  const records=()=>page.evaluate(()=>window.records)
  const id=await page.evaluate(()=>window.start())
  try{await waitFrame(id,'started',30000)}catch(e){console.log('INIT ERROR',JSON.stringify(await records()));throw e}
  const first=await last(id);console.log(name,'COLD',JSON.stringify(first), 'CSS', JSON.stringify(await page.locator('canvas').boundingBox()))
  assert.equal(first.x,320)
  await page.locator('canvas').focus()
  await page.waitForFunction(()=>window.records.some(r=>r.kind==='FOCUS_STATE'&&r.detail===0))
  await page.keyboard.press('Enter')
  await page.keyboard.down('ArrowRight')
  await waitFrame(id,'moveRight')
  const event=await page.evaluate(()=>window.events.find(e=>e.code===79&&e.down))
  const moved=await page.evaluate(({id,t})=>window.views.find(v=>v.id===id&&v.t>=t&&v.x>320),{id,t:event.t})
  console.log(name,'KEY_TO_PIXEL_MS',Math.round(moved.t-event.t),'first x',moved.x)
  await page.waitForTimeout(180);const held=await last(id);assert.ok(held.x>moved.x)
  await page.keyboard.up('ArrowRight');await page.waitForTimeout(100);const released=await last(id)
  await page.waitForTimeout(180);assert.equal((await last(id)).x,released.x)
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(150);assert.ok((await last(id)).x>released.x)
  await page.locator('#outside').focus();await page.waitForTimeout(100);const blur=await last(id)
  await page.waitForTimeout(160);assert.equal((await last(id)).x,blur.x)
  await page.locator('canvas').focus();await page.waitForTimeout(160);assert.equal((await last(id)).x,blur.x)
  // Browser-level repeat of still-held right key must not revive motion after focus recovery.
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(120);assert.equal((await last(id)).x,blur.x)
  await page.keyboard.up('ArrowRight');await page.keyboard.down('ArrowLeft');await page.waitForTimeout(150);assert.ok((await last(id)).x<blur.x)
  await page.keyboard.up('ArrowLeft');await page.waitForTimeout(80)
  console.log(name,'KEYS',JSON.stringify({first:moved.x,held:held.x,released:released.x,blur:blur.x,left:(await last(id)).x,states:(await records()).filter(r=>r.kind==='KEY_STATE').map(r=>r.detail)}))
  assert.ok((await records()).some(r=>r.kind==='KEY_STATE'&&r.detail.code===79&&r.detail.down&&r.detail.state===1))
  assert.ok((await records()).some(r=>r.kind==='KEY_STATE'&&r.detail.code===79&&!r.detail.down&&r.detail.state===0))
  await waitFrame(id,'enemy')
  await page.keyboard.press('p');await page.waitForTimeout(100);const paused=await last(id);await page.waitForTimeout(200);const still=await last(id);assert.equal(still.enemyY,paused.enemyY);assert.equal(still.x,paused.x)
  await page.keyboard.press('p');await page.waitForTimeout(250);const resumed=await last(id);assert.notEqual(resumed.enemyY,paused.enemyY)
  console.log(name,'PAUSE',paused.enemyY,still.enemyY,resumed.enemyY)
  const steady=await page.evaluate(id=>window.views.filter(v=>v.id===id&&v.seq>3),id)
  const intervals=steady.slice(1).map((v,i)=>v.t-steady[i].t)
  console.log(name,'STEADY',JSON.stringify({frameBytes:921600,frames:steady.length,interval:stats(intervals),transport:stats(steady.map(v=>v.transport)),canvasDrawRead:stats(steady.map(v=>v.paintRead)),fps:Math.round(1000*intervals.length/(steady.at(-1).t-steady[0].t)*10)/10}))
  // Intentional slow acknowledgment to force coalescing; simulation ticks continue.
  const pre=await last(id);await page.evaluate(()=>window.ackDelay=180);await page.keyboard.down('ArrowRight');await page.waitForTimeout(650);const slow=await last(id);await page.keyboard.up('ArrowRight')
  assert.ok(slow.skipped>pre.skipped);assert.ok(slow.ticks>pre.ticks);assert.ok(slow.x>pre.x)
  const slowKey=await page.evaluate(()=>window.events.filter(e=>e.down&&e.code===79).at(-1))
  const slowFirst=await page.evaluate(({id,t,x})=>window.views.find(v=>v.id===id&&v.t>=t&&v.x>x),{id,t:slowKey.t,x:pre.x})
  assert.ok(slowFirst);console.log(name,'BACKPRESSURE',JSON.stringify({skipBefore:pre.skipped,skipDuring:slow.skipped,seqDelta:slow.seq-pre.seq,tickDelta:slow.ticks-pre.ticks,xBefore:pre.x,xAfter:slow.x,keyToPixelMs:Math.round(slowFirst.t-slowKey.t)}))
  if(receipt)await page.locator('canvas').screenshot({path:resolve(receipt,name+'.png')})
  await page.locator('#stop').click();await page.waitForFunction(id=>window.records.some(r=>r.id===id&&r.kind==='STOPPED'),id)
  const stopped=(await records()).find(r=>r.id===id&&r.kind==='STOPPED')
  const finalSeq=(await last(id)).seq
  await page.evaluate(()=>window.ackDelay=0)
  const restarted=await page.evaluate(()=>window.start());await waitFrame(restarted,'started',30000)
  const restartFirst=await page.evaluate(id=>window.views.find(v=>v.id===id),restarted);
  await page.waitForTimeout(120);assert.equal((await last(id)).seq,finalSeq);assert.equal((await last(restarted)).x,320);assert.equal(await page.evaluate(()=>window.stale),0)
  console.log(name,'STOP_RESTART',JSON.stringify({stopMs:stopped.stopMs,oldSeq:finalSeq,newSeq:(await last(restarted)).seq,newX:320,restartFirstMs:restartFirst.sinceStart,stale:await page.evaluate(()=>window.stale)}))
  await page.locator('#stop').click();await page.waitForFunction(id=>window.records.some(r=>r.id===id&&r.kind==='STOPPED'),restarted)
  const unexpected=(await records()).filter(r=>r.kind==='ERROR')
  assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[])
  await page.close()
 }
 console.log('PASS real 640x360 unmodified P1-U4-L06, SDL held keys, bounded frames, blur, pause, stop/restart; tablet/phone viewport only, not devices.')
}finally{if(browser)await browser.close();server.close()}
