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


await open('P1-U4-L06')
await checkGates('P1-U4-L06')
const reference=fixture.find(x=>x.id==='P1-U4-L06').reference
const original=reference.slice(0,reference.indexOf('\ndef check_game('))+'\ntry:\n    await play()\nfinally:\n    pygame.quit()'
const student=original.replace('end = time() + 60','end = time() + 60\n    previous = None')
 .replace('screen.fill((13, 23, 47))','state = (game.state, game.outcome, game.level, game.score, game.life)\n        if state != previous:\n            print("PLAY", *state, game.counts["hit"], game.counts["win"])\n            previous = state\n        screen.fill((13, 23, 47))')
 .replace('label(f"{game.state} {game.outcome} | Level {game.level} Score {game.score} Life {game.life}", 14)','title = {"menu": "STAR HARBOR", "playing": "PILOT TRAINING", "paused": "STANDBY", "game_over": "MISSION " + game.outcome}[game.state]\n        label(f"{title} | L{game.level} Score {game.score} Life {game.life}", 14)')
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
 return {ship:min===640?null:Math.round((min+max)/2),enemies,title:hash(0,10,640,30),motion:hash(0,160,640,200)}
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
const {a:menu,t:started}=await start(student)
await page.waitForTimeout(450);assert.deepEqual(await snap(),menu)
await stage.screenshot({path:'/tmp/kc-u4-game-menu.png'})
await key('Enter');await waitTrace('PLAY playing - 1 0 3')
await waitSample(s=>s.enemies.length>0&&s.enemies[0].top>20)
const paused=await key('p');await waitTrace('PLAY paused')
await page.waitForTimeout(500);assert.deepEqual(await snap(),paused)
await stage.screenshot({path:'/tmp/kc-u4-game-paused.png'})
await key('p');await waitSample(s=>s.motion!==paused.motion)
const safe=await moveTo(22);console.log('NATURAL_WIN_DODGE',JSON.stringify(safe))
await waitTrace('PLAY game_over WIN 5 20 3 0 1',35000)
const win=await snap();assert.notEqual(win.title,menu.title);await stage.screenshot({path:'/tmp/kc-u4-game-win.png'})
console.log('LIVE_WIN',JSON.stringify(win),await stdout())
const retry=await key('r');assert.equal(retry.ship,320);assert.equal(retry.enemies.length,0);assert.equal(retry.title,menu.title)
await key('Enter')
for(let i=0;i<3;i++){
 const target=70+85*i
 await moveTo(target)
 const approach=await waitSample(s=>s.enemies.some(e=>e.x===target&&e.center>250&&e.center<287),8000)
 await waitTrace(i===2?'PLAY game_over LOSE':' '+(2-i)+' '+(i+1)+' 1',5000)
 console.log('NATURAL_COLLISION',i,JSON.stringify(approach),await stdout())
}
const lose=await snap();assert.notEqual(lose.title,win.title);await waitTrace('PLAY game_over LOSE 2')
await stage.screenshot({path:'/tmp/kc-u4-game-lose.png'})
console.log('LIVE_LOSE',JSON.stringify(lose),await stdout())
await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-stdout]')?.textContent.includes('60-second session complete')&&document.querySelectorAll('iframe').length===0,{},{timeout:70000})
const finalUI=await page.getByTestId('p0-unit-stdout').textContent();assert.ok(finalUI.includes('PLAY game_over WIN')&&finalUI.includes('PLAY game_over LOSE')&&finalUI.includes('60-second session complete'));console.log('NATURAL_60_SECOND_COMPLETION',Date.now()-started,finalUI)
await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000});const replay=await start(null);assert.deepEqual(replay.a,menu);await stop();console.log('DRAFT_REPLAY_MENU')
const neg=await start(student.replace('if self.state != "playing":','if self.state == "menu":'));await key('Enter');await waitSample(s=>s.enemies.length>0&&s.enemies[0].top>160);const negPause=await key('p');await page.waitForTimeout(500);assert.notEqual((await snap()).motion,negPause.motion);console.log('NEGATIVE_PAUSE_MOVES');await stop()
await start(student.replace('if key == pygame.K_r:\n            self.reset()','if key == pygame.K_r:\n            self.state = "menu"'));await key('Enter');await waitSample(s=>s.enemies.length>0&&s.enemies[0].top>160);const stale=await key('r');assert.ok(stale.enemies.length>0);console.log('NEGATIVE_RETRY_STALE',JSON.stringify(stale));await stop()
await start(student);await key('Enter');await waitSample(s=>s.enemies.length>0&&s.enemies[0].top>160);const restored=await key('p');await page.waitForTimeout(400);assert.deepEqual(await snap(),restored);const fresh=await key('r');assert.equal(fresh.enemies.length,0);assert.equal(fresh.ship,320);await stop();console.log('RESTORED_PAUSE_RETRY REVIEW_REQUIRED')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u4-game-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
