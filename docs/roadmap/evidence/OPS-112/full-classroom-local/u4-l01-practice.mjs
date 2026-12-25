import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const fixture=JSON.parse(fs.readFileSync('/tmp/kc-runtime-recovery/learner-inputs/cases-current.json'))
let page;try{
page=await browser.newPage({viewport:{width:1440,height:900}})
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


await open('P1-U4-L01')
await checkGates('P1-U4-L01')
const original=fixture.find(x=>x.id==='P1-U4-L01').reference
const student=original.replace('MENU: Enter to start','READY - ENTER starts')
 .replace('PLAYING: Space / E to end','TRAIN - SPACE fires, E ends')
 .replace('GAME OVER: R to retry','DONE - R retries')
 .replace('if state == "playing":\n            pygame.draw.circle','if state == "menu":\n            pygame.draw.rect(screen, (255, 180, 60), (260, 120, 120, 12))\n        if state == "playing":\n            pygame.draw.circle')
assert.notEqual(student,original)
const samples=()=>page.locator('canvas').evaluate(c=>{
 const g=c.getContext('2d'),d=g.getImageData(0,0,640,360).data
 function hash(y0,y1){let h=2166136261;for(let y=y0;y<y1;y++)for(let x=0;x<640;x++){let i=(y*640+x)*4;for(let j=0;j<4;j++)h=Math.imul(h^d[i+j],16777619)}return(h>>>0).toString(16)}
 const sample=(x,y)=>Array.from(d.slice((y*640+x)*4,(y*640+x)*4+4))
 return {title:hash(20,51),shots:hash(51,85),deco:sample(320,126),circle:sample(320,180),whole:hash(0,360)}
})
const stage=page.locator('canvas')
const start=async(source)=>{
 await change(source);await run()
 await page.waitForFunction(()=>{const c=document.querySelector('canvas');return c&&c.getContext('2d').getImageData(320,126,1,1).data[0]===255},{},{timeout:60000})
 await stage.click({position:{x:100,y:90}});assert.equal(await stage.evaluate(c=>document.activeElement===c),true)
 return samples()
}
const key=async(k)=>{await page.keyboard.press(k);await page.waitForTimeout(180);return samples()}
const stop=async()=>{await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:30000})}
const menu=await start(student)
assert.deepEqual(menu.deco,[255,180,60,255]);assert.deepEqual(menu.circle,[13,23,47,255])
await stage.screenshot({path:'/tmp/kc-u4-menu.png'})
const menuSpace=await key('Space');assert.deepEqual(menuSpace,menu)
const play=await key('Enter');assert.notEqual(play.title,menu.title);assert.deepEqual(play.circle,[110,210,255,255]);assert.deepEqual(play.deco,[13,23,47,255]);assert.equal(play.shots,menu.shots)
await stage.screenshot({path:'/tmp/kc-u4-play.png'})
const fired=await key('Space');assert.notEqual(fired.shots,play.shots);assert.equal(fired.title,play.title)
const over=await key('e');assert.notEqual(over.title,play.title);assert.equal(over.shots,fired.shots);assert.deepEqual(over.circle,[13,23,47,255])
await stage.screenshot({path:'/tmp/kc-u4-over.png'})
const overSpace=await key('Space');assert.deepEqual(overSpace,over)
const retry=await key('r');assert.deepEqual(retry,menu);console.log('ACTUAL_MENU_PLAY_END_RETRY',JSON.stringify({menu,play,fired,over,retry}))
await stop()
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
await run();await page.waitForFunction(()=>{const c=document.querySelector('canvas');return c&&c.getContext('2d').getImageData(320,126,1,1).data[0]===255},{},{timeout:60000})
assert.deepEqual(await samples(),menu);console.log('REAL_DRAFT_REOPEN',JSON.stringify(await samples()));await stop()
const bad1=await start(student.replace('state == "playing" and key == pygame.K_SPACE','key == pygame.K_SPACE'))
const badMenu=await key('Space');assert.equal(badMenu.title,bad1.title);assert.notEqual(badMenu.shots,bad1.shots);console.log('NEGATIVE_MENU_FIRES',JSON.stringify({bad1,badMenu}));await stop()
const bad2=await start(student.replace('state, shots = "menu", 0\n    return','state = "menu"\n    return'))
await key('Enter');await key('Space');await key('e');const badRetry=await key('r');assert.equal(badRetry.title,bad2.title);assert.notEqual(badRetry.shots,bad2.shots);console.log('NEGATIVE_RETRY_SHOTS_STALE',JSON.stringify({bad2,badRetry}));await stop()
const recovered=await start(student);assert.deepEqual(recovered,menu);await key('Enter');await key('Space');await key('e');assert.deepEqual(await key('r'),menu);await stop()
console.log('REAL_RESTORE_MENU',JSON.stringify(recovered),'REVIEW_REQUIRED')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u4-menu-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
