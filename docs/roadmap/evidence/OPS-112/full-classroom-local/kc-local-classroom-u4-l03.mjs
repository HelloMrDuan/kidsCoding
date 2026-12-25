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


await open('P1-U4-L03')
await checkGates('P1-U4-L03')
const original=fixture.find(x=>x.id==='P1-U4-L03').reference
const student=original.replace('pygame.K_1, pygame.K_3, pygame.K_5','pygame.K_1, pygame.K_2, pygame.K_3, pygame.K_5')
 .replace('Keys 1, 3, 5','Keys 1, 2, 3, 5')
 .replace('pygame.draw.rect(screen, (245, 135, 155), (int(x), int(y), 24, 16))','if ((x - 60) // 105) % 2 == 0:\n                pygame.draw.rect(screen, (70, 220, 155), (int(x), int(y), 12, 10))\n            else:\n                pygame.draw.rect(screen, (245, 135, 155), (int(x), int(y), 24, 16))')
assert.notEqual(student,original)
const stage=page.locator('canvas')
const snapshot=()=>stage.evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,640,360).data
 const groups=[]
 for(let lane=0;lane<6;lane++){
  const x0=60+lane*105,small=lane%2===0,color=small?[70,220,155]:[245,135,155],w=small?12:24
  let top=-1
  for(let y=0;y<=360;y++){
   const i=(y*640+x0)*4
   const hit=y<360&&d[i]===color[0]&&d[i+1]===color[1]&&d[i+2]===color[2]
   if(hit&&top<0)top=y
   if(!hit&&top>=0){let width=0; const row=top; for(let x=x0;x<Math.min(x0+w,640);x++){const z=(row*640+x)*4;if(d[z]===color[0]&&d[z+1]===color[1]&&d[z+2]===color[2])width++}
    groups.push({lane,top,bottom:y-1,width,height:y-top});top=-1}
  }
 }
 return {time:performance.now(),groups}
})
const waitForStage=()=>page.waitForFunction(()=>{const c=document.querySelector('canvas');if(!c)return false;const d=c.getContext('2d').getImageData(0,0,1,1).data;return d[0]===13&&d[1]===23&&d[2]===47},{},{timeout:60000})
const stop=async()=>{await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:30000})}
const start=async(source,level)=>{if(source!==null)await change(source);await run();await waitForStage();await stage.click({position:{x:100,y:80}});assert.equal(await stage.evaluate(c=>document.activeElement===c),true);await page.keyboard.press(String(level))}
const waitSample=async(predicate,timeout=8000)=>{const deadline=Date.now()+timeout;while(Date.now()<deadline){const s=await snapshot();if(predicate(s))return s;await page.waitForTimeout(35)}throw Error('no matching real pixels')}
const measure=async(source,level)=>{
 await start(source,level)
 const a=await waitSample(s=>s.groups.some(g=>g.lane===0&&g.top>=20&&g.top<=90&&g.height===10&&g.width===12))
 await page.waitForTimeout(500)
 const b=await snapshot(), g1=a.groups.find(g=>g.lane===0),g2=b.groups.find(g=>g.lane===0&&g.top>g1.top)
 assert.ok(g2,'first lane still visible')
 const speed=(g2.top-g1.top)/(b.time-a.time)*1000
 const sizes=await waitSample(s=>s.groups.some(g=>g.lane===1&&g.height===16&&g.width===24)&&s.groups.some(g=>g.lane===0&&g.height===10&&g.width===12))
 console.log('REAL_DIFFICULTY_SPEED',JSON.stringify({level,speed,a,b,sizes}))
 await stage.screenshot({path:'/tmp/kc-u4-enemies-level'+level+'.png'})
 await stop();return speed
}
const speeds=[]
for(const level of [1,2,5])speeds.push(await measure(student,level))
assert.ok(speeds[0]>75&&speeds[0]<125)
assert.ok(speeds[1]>95&&speeds[1]<145&&speeds[1]>speeds[0]+8)
assert.ok(speeds[2]>145&&speeds[2]<210&&speeds[2]>speeds[1]+30)
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
const replay=await measure(null,2);assert.ok(replay>95&&replay<145)
console.log('DRAFT_REPLAY_LEVEL2',replay)
const stress=student.replace('return (11 - level) / 10, 80 + 20 * level','return 0.17, 80 + 20 * level')
const cap=async(source,level,expected)=>{
 await start(source,level)
 const samples=[];const until=Date.now()+2400
 while(Date.now()<until){samples.push(await snapshot());await page.waitForTimeout(75)}
 const max=Math.max(...samples.map(s=>s.groups.length));console.log('REAL_STRESS_CAP',JSON.stringify({level,max,peak:samples.find(s=>s.groups.length===max)}))
 assert.equal(max,expected)
 await stop()
}
for(const level of [1,2,5])await cap(stress,level,5)
const constant=student.replace('80 + 20 * level','100')
const wrongSpeed=await measure(constant,5);assert.ok(wrongSpeed<125);console.log('NEGATIVE_FIXED_SPEED',wrongSpeed)
await start(stress.replace('if len(enemies) < ENEMY_LIMIT:','if True:'),2)
const overflow=await waitSample(s=>s.groups.length>5);console.log('NEGATIVE_LIMIT_REMOVED',JSON.stringify(overflow));await stop()
const restored=await measure(student,5);assert.ok(restored>145);await cap(stress,2,5);await change(student)
console.log('REAL_RESTORED_ENEMIES REVIEW_REQUIRED')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u4-enemies-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
