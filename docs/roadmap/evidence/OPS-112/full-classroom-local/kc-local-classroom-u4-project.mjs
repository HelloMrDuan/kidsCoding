import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const fixture=JSON.parse(fs.readFileSync('/tmp/kc-runtime-recovery/learner-inputs/cases-current.json'))
let page;try{
page=await browser.newPage({viewport:{width:1440,height:900}})
await page.addInitScript(()=>{
 window.__trace=''
 window.addEventListener('message',e=>{
  const f=document.querySelector('iframe')
  if(e.origin==='null'&&f&&e.source===f.contentWindow&&e.data?.kind==='STDOUT'&&typeof e.data.text==='string')window.__trace+=e.data.text
 })
})
const origin='http://127.0.0.1:3037', preview=origin+'/learn/pygame-local-preview/', portfolio=origin+'/learn/portfolio?view=local&pygamePreview=1'
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)})
const owner=async()=>await page.evaluate(async()=> (await (await fetch('/api/lesson-draft-owner')).json()).owner)
const progress=async()=>page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.endsWith(':kc-progress')||k==='kc-progress').map(([k,v])=>[k,JSON.parse(v).completedLessonIds??[],JSON.parse(v).completedCourseIds??[]]).sort())
const open=async(id)=>{await page.goto(preview+id,{timeout:120000});await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})}
const go=()=>page.getByTestId('p0-unit-continue').click()
const change=async(source)=>{const editor=page.locator('.cm-content');await editor.click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText(source);await page.waitForTimeout(400)}
const run=()=>page.getByTestId('p0-unit-run').click({timeout:30000})
const next=()=>page.getByTestId('p0-unit-next').click()
const checkGates=async(id)=>{
 await go();await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='demo');await go();await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='gate');console.log('GATE_PHASE',id)
 for(let gate=0;gate<2;gate++){
  const c=fixture.find(x=>x.id===id&&x.gate===gate)
  await change(c.reference);console.log('EDIT',id,gate,(await page.locator('.cm-content').innerText()).slice(0,100));await run();console.log('RUN',id,gate);await page.waitForTimeout(1200);console.log('FEEDBACK',await page.getByTestId('p0-unit-feedback').textContent())
  await page.waitForFunction(()=>{const e=document.querySelector('[data-testid=p0-unit-feedback]');return e&&(e.textContent.includes('本关通过')||e.textContent.includes('已停止')||e.textContent.includes('报错'))},{},{timeout:60000});console.log('TERMINAL_GATE',await page.getByTestId('p0-unit-feedback').textContent());assert.ok((await page.getByTestId('p0-unit-feedback').textContent()).includes('本关通过'))
  assert.equal(await page.locator('iframe').count(),0);console.log('GATE',id,gate,await page.getByTestId('p0-unit-stdout').textContent());await next()
 }
}


await open('P1-U4-PROJECT')
await checkGates('P1-U4-PROJECT')
const reference=fixture.find(x=>x.id==='P1-U4-PROJECT').reference
const original=reference.slice(0,reference.indexOf('\ndef check_game('))+'\ntry:\n    await play()\nfinally:\n    pygame.quit()'
const student=original.replace('self.enemies = []','self.enemies = []\n        self.shield = self.used = False')
 .replace('elif key == pygame.K_s:', 'elif key == pygame.K_SPACE and self.state == "playing" and not self.used:\n            self.shield = self.used = True\n            self.note = "Shield armed"\n        elif key == pygame.K_s:')
 .replace('self.life = max(0, self.life - 1)','if self.shield:\n                    self.shield = False\n                    self.note = "Shield absorbed collision"\n                else:\n                    self.life = max(0, self.life - 1)')
 .replace('end = time() + 60','end = time() + 60\n    previous = None')
 .replace('screen.fill((13, 23, 47))','state = (game.state, game.outcome, game.level, game.score, game.life, game.shield, game.used, game.counts["hit"])\n        if state != previous:\n            print("PLAY", *state)\n            previous = state\n        screen.fill((13, 23, 47))')
 .replace('Enter start | Arrows dodge | P pause | R retry','Enter start | Arrows | Space shield | P | R')
 .replace('for x, y in game.enemies:\n            pygame.draw.circle','if game.shield:\n            pygame.draw.circle(screen, (250, 190, 60), (int(game.x), 312), 32, 3)\n        for x, y in game.enemies:\n            pygame.draw.circle')
.replace(/\bgame\./g, 'g.').replace('game = Game()', 'g = Game()').replaceAll('previous','prev').replace('S save | L load | C clear counts | Esc end','S/save L/load C/clear Esc').replace('Shield armed','Shield on').replaceAll('\n\n','\n')
assert.ok(student.length<=5000)
const stage=page.locator('canvas')
const snap=()=>stage.evaluate(c=>{
 const ctx=c.getContext('2d'), d=ctx.getImageData(0,0,640,360).data
 const hash=(x,y,w,h)=>{let v=2166136261;for(const n of ctx.getImageData(x,y,w,h).data)v=Math.imul(v^n,16777619);return (v>>>0).toString(16)}
 let min=640,max=-1
 for(let y=290;y<=334;y++)for(let x=0;x<640;x++){let i=(y*640+x)*4;if(d[i]===92&&d[i+1]===211&&d[i+2]===255){min=Math.min(min,x);max=Math.max(max,x)}}
 const enemies=[]
 for(const x of [70,155,240,325,410,495]){
  let first=-1
  for(let y=0;y<=360;y++){const i=(y*640+x)*4,hit=y<360&&d[i]===245&&d[i+1]===135&&d[i+2]===155
   if(hit&&first<0)first=y
   if(!hit&&first>=0){enemies.push({x,top:first,bottom:y-1,center:(first+y-1)/2});first=-1}}
 }
 let ring=0;for(let y=268;y<355;y++)for(let x=0;x<640;x++){const i=(y*640+x)*4;if(d[i]===250&&d[i+1]===190&&d[i+2]===60)ring++}
 return {ring,ship:min===640?null:Math.round((min+max)/2),enemies,title:hash(0,10,640,30),motion:hash(0,160,640,200)}
})
const waitSample=async(fn,timeout=6000)=>{const end=Date.now()+timeout;while(Date.now()<end){const r=await snap();if(fn(r))return r;await page.waitForTimeout(45)}throw Error('no matching pixels: '+JSON.stringify(await snap()))}
const stdout=()=>page.evaluate(()=>window.__trace)
const waitTrace=async(s,timeout=10000)=>page.waitForFunction(s=>window.__trace.includes(s),s,{timeout})
const key=async(k)=>{await page.keyboard.press(k);await page.waitForTimeout(160);return snap()}
const stop=async()=>{await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:30000})}
const start=async(source)=>{if(source!==null)await change(source);await page.evaluate(()=>{window.__trace=''});const t=Date.now();await run();const a=await waitSample(s=>s.ship===320,60000);await stage.click({position:{x:100,y:80}});assert.equal(await stage.evaluate(c=>document.activeElement===c),true);return {a,t}}
const moveTo=async(x)=>{
 let s=await snap(),deadline=Date.now()+3500
 while(Math.abs(s.ship-x)>10&&Date.now()<deadline){
  const k=s.ship>x?'ArrowLeft':'ArrowRight';await page.keyboard.down(k)
  try{while(Date.now()<deadline){s=await snap();if(Math.abs(s.ship-x)<=10||(k==='ArrowLeft'?s.ship<x:s.ship>x))break;await page.waitForTimeout(20)}}finally{await page.keyboard.up(k)}
  await page.waitForTimeout(90);s=await snap()
 }
 assert.ok(Math.abs(s.ship-x)<=15,'ship '+s.ship+' target '+x);return s
}
const {a:menu}=await start(student)
await page.waitForTimeout(400);assert.deepEqual(await snap(),menu)
assert.deepEqual(await key('Space'),menu);assert.equal(menu.ring,0)
await key('Enter');await waitTrace('PLAY playing - 1 0 3 False False 0')
const armed=await key('Space');assert.ok(armed.ring>0);await waitTrace('True True 0');await stage.screenshot({path:'/tmp/kc-u4-project-shield.png'})
const repeated=await key('Space');assert.equal(repeated.ring,armed.ring)
await moveTo(70)
await waitSample(s=>s.enemies.some(e=>e.x===70&&e.center>250&&e.center<286),8000)
await waitTrace('3 False True 1',5000)
const absorbed=await snap();assert.equal(absorbed.ring,0)
await stage.screenshot({path:'/tmp/kc-u4-project-absorbed.png'})
assert.equal((await key('Space')).ring,0)
await moveTo(155)
await waitTrace('2 False True 2',9000)
console.log('REAL_SHIELD_ONCE_COLLISIONS',JSON.stringify({menu,armed,absorbed,afterSecond:await snap()}),await stdout())
await key('p');const paused=await snap();await page.waitForTimeout(400);assert.deepEqual(await snap(),paused)
await key('s');const stored=await snap();await key('r');const reset=await snap();assert.equal(reset.ring,0);assert.equal(reset.ship,320);assert.equal(reset.enemies.length,0)
await key('l');await waitTrace('PLAY menu - 2');assert.equal((await snap()).ring,0)
await key('c');await stage.screenshot({path:'/tmp/kc-u4-project-restored.png'})
await key('r');await key('Enter');const rearmed=await key('Space');assert.ok(rearmed.ring>0);await stop()
console.log('RESET_SAVE_LOAD_CLEAR',JSON.stringify({stored,reset,rearmed}),await stdout())
await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
const replay=await start(null);assert.deepEqual(replay.a,menu);await key('Enter');assert.ok((await key('Space')).ring>0);await stop();console.log('DRAFT_REPLAY_SHIELD')
await start(student.replace('and not self.used:',':'));await key('Enter');await key('Space');await moveTo(70);await waitTrace('3 False True 1',9000);const unlimited=await key('Space');assert.ok(unlimited.ring>0);console.log('NEGATIVE_UNLIMITED_SHIELD',JSON.stringify(unlimited));await stop()
await start(student.replace('self.shield = False\n                    self.note = "Shield absorbed collision"','self.shield = False\n                    self.life -= 1'));await key('Enter');await key('Space');await moveTo(70);await waitTrace('2 False True 1',9000);console.log('NEGATIVE_SHIELD_STILL_HIT',await stdout());await stop()
await start(student);await key('Enter');await key('Space');await moveTo(70);await waitTrace('3 False True 1',9000);assert.equal((await key('Space')).ring,0);await stop();console.log('RESTORED_PROJECT_SHIELD REVIEW_REQUIRED_PEER_PLAY')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u4-project-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
