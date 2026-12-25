import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createReadStream } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const require=createRequire(resolve(process.env.CODE_REPO,'apps/web/package.json'))
const {chromium}=require('playwright')
const files=new Map([...['parent.html','frame.html','pygame-runtime-protocol.js','pygame-audio-sink.js','pygame-run-controller.js','static-pygame.js','static-pygame.wasm','pygame-pure.zip'].map(n=>[n,fileURLToPath(new URL(n,import.meta.url))]),['python313.zip',process.env.PYTHON_STDLIB_ZIP]])
const server=createServer((req,res)=>{const n=req.url==='/'?'parent.html':req.url.slice(1);if(!files.has(n)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream');createReadStream(files.get(n)).on('error',()=>res.destroy()).pipe(res)})
server.listen(0,'127.0.0.1');await once(server,'listening')
let browser
try {
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
 console.log('Chrome',browser.version())
 for(const [name,viewport] of [['desktop',{width:960,height:600}],['scaled',{width:390,height:844}]]){
  const page=await browser.newPage({viewport}),errs=[],pageErrors=[]
  page.on('pageerror',e=>pageErrors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.ready)
  const clickAt=async(x,y)=>{const rect=await page.locator('canvas').boundingBox();await page.mouse.click(rect.x+x/640*rect.width,rect.y+y/360*rect.height)}
  const last=async(id,seq)=>{await page.waitForFunction(({id,seq})=>window.frames.some(x=>x.id===id&&x.seq===seq),{id,seq},{timeout:30000});return page.evaluate(({id,seq})=>({frame:window.frames.find(x=>x.id===id&&x.seq===seq),state:window.events.filter(x=>x.id===id&&x.kind==='STATE')[seq-1]?.detail,mouse:window.events.filter(x=>x.id===id&&x.kind==='POINTER_STATE').at(-1)?.detail}),{id,seq})}
  const run=async(mode)=>{await page.evaluate(mode=>window.mode=mode,mode);await page.locator('#run').click();const id=await page.evaluate(()=>window.started);await page.waitForFunction(id=>window.events.some(x=>x.id===id&&x.kind==='FOCUS_STATE'&&x.detail===0),id,{timeout:30000});return id}
  const stop=async id=>{await page.locator('#stop').click();await page.waitForFunction(id=>window.states.some(x=>x.id===id&&x.phase==='stopped'),id)}
  for(const mode of ['win','lose','play']){
   const id=await run('fixed-'+mode)
   const initial=await last(id,1)
   assert.equal(initial.state.state,mode)
   const expected=mode==='win'?{score:80,lives:3,bricks:0}:mode==='lose'?{score:0,lives:0,bricks:8}:{score:0,lives:3,bricks:8}
   for(const k of Object.keys(expected))assert.equal(initial.state[k],expected[k])
   assert.equal(initial.frame.bricks,expected.bricks)
   const rect=await page.locator('canvas').boundingBox()
   const outer=await page.locator('#outer').boundingBox()
   // Click in actual letterbox/border outside the rendered Canvas.
   const n=await page.evaluate(id=>window.sent.filter(x=>x.id===id&&x.kind==='POINTER_DOWN').length,id)
   await page.mouse.click(outer.x+2,outer.y+2);await page.waitForTimeout(100)
   assert.equal(await page.evaluate(id=>window.sent.filter(x=>x.id===id&&x.kind==='POINTER_DOWN').length,id),n)
   await clickAt(240,255)
   const outside=await last(id,2)
   assert.equal(outside.state.state,mode);assert.equal(outside.state.bricks,expected.bricks)
   assert.equal(outside.mouse.result,0)
   await clickAt(320,255)
   const inside=await last(id,3)
   const want=mode==='play'?'play':'ready'
   assert.equal(inside.state.state,want);assert.equal(inside.state.bricks,8);assert.equal(inside.state.score,0);assert.equal(inside.state.lives,3)
   assert.equal(inside.frame.bricks,8);assert.equal(inside.mouse.result,0)
   assert.ok(Math.abs(inside.mouse.x-320)<=2&&Math.abs(inside.mouse.y-255)<=2)
   if(mode!=='play'){assert.deepEqual(initial.frame.retryPixel,[81,208,186]);assert.deepEqual(outside.frame.retryPixel,[81,208,186]);assert.notDeepEqual(inside.frame.retryPixel,[81,208,186])}
   assert.equal(await page.evaluate(id=>window.sent.filter(x=>x.id===id&&x.kind==='KEY').length,id),0)
   console.log('RETRY',JSON.stringify({name,mode,id,css:{width:rect.width,height:rect.height},initial,outside,inside,letterboxForwarded:0,keyMessages:0}))
   await stop(id)
  }
  const keyId=await run('fixed-win')
  await last(keyId,1);await page.keyboard.press('r');const reset=await last(keyId,2)
  assert.equal(reset.state.state,'ready');assert.equal(reset.state.bricks,8)
  console.log('R_CONTROL',JSON.stringify({name,state:reset.state}));await stop(keyId)
  errs.push(...await page.evaluate(()=>window.states.filter(s=>s.phase==='error')))
  assert.deepEqual(errs,[]);assert.deepEqual(pageErrors,[]);await page.close()
 }
 console.log('PASS real browser primary pointer, real SDL mouse events, original P1-U3-L06 hit-testing and state; scaled viewport not physical touch.')
}finally{if(browser)await browser.close();server.close()}
