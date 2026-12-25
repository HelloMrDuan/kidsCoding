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


await open('P1-U4-L02')
await checkGates('P1-U4-L02')
const original=fixture.find(x=>x.id==='P1-U4-L02').reference
const student=original.replace('def make_ship():','def make_ship(thruster=False):')
 .replace('(92, 211, 255)','(72, 220, 180)').replace('(255, 230, 115)','(250, 185, 90)')
 .replace('pygame.draw.rect(ship, (247, 161, 97), (28, 47, 8, 8))','if thruster:\n        pygame.draw.circle(ship, (220, 100, 210), (32, 51), 6)\n    else:\n        pygame.draw.rect(ship, (220, 100, 210), (28, 47, 8, 8))')
 .replace('ship = make_ship()\n    x = 288','thruster = False\n    ship = make_ship(thruster)\n    x = 288')
 .replace('x = min(576, x + 16)','x = min(576, x + 16)\n            if event.type == pygame.KEYDOWN and event.key == pygame.K_SPACE:\n                thruster = not thruster\n                ship = make_ship(thruster)')
 .replace('Original ship | Left / Right','My ship | Arrows / Space booster')
assert.notEqual(student,original)
const stage=page.locator('canvas')
const snapshot=()=>stage.evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,640,360).data
 const rgb=(x,y)=>Array.from(d.slice((y*640+x)*4,(y*640+x)*4+4))
 function colorCount(color){let minX=640,maxX=-1,minY=360,maxY=-1,n=0;for(let y=100;y<300;y++)for(let x=0;x<640;x++){const i=(y*640+x)*4;if(d[i]===color[0]&&d[i+1]===color[1]&&d[i+2]===color[2]){n++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}}return {n,bounds:[minX,minY,maxX,maxY]}}
 const hull=colorCount([72,220,180]), cockpit=colorCount([250,185,90]),boost=colorCount([220,100,210])
 const x=Math.round((hull.bounds[0]+hull.bounds[2])/2)-32
 return {hull,cockpit,boost,x,corner:rgb(x,148),lineThroughTransparent:rgb(x,180)}
})
const waitForShip=()=>page.waitForFunction(()=>{const c=document.querySelector('canvas');return c&&c.getContext('2d').getImageData(320,152,1,1).data[1]===220},{},{timeout:60000})
const start=async(source)=>{await change(source);await run();await waitForShip();await stage.click({position:{x:100,y:80}});assert.equal(await stage.evaluate(c=>document.activeElement===c),true);return snapshot()}
const key=async(k)=>{await page.keyboard.press(k);await page.waitForTimeout(200);return snapshot()}
const stop=async()=>{await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:30000})}
const checkTransparent=(r,x,count)=>{assert.equal(r.x,x);assert.equal(r.boost.n,count);assert.ok(r.hull.n>0&&r.cockpit.n>0);assert.deepEqual(r.corner,[13,23,47,255]);assert.deepEqual(r.lineThroughTransparent,[58,92,135,255])}
const first=await start(student);checkTransparent(first,288,64)
await stage.screenshot({path:'/tmp/kc-u4-ship-square.png'})
const circle=await key('Space');checkTransparent(circle,288,104)
await stage.screenshot({path:'/tmp/kc-u4-ship-circle.png'})
const moved=await key('ArrowRight');checkTransparent(moved,304,104)
const square=await key('Space');checkTransparent(square,304,64);console.log('REAL_SHIP_THREE_COLORS_TRANSPARENT_BOOST',JSON.stringify({first,circle,moved,square}))
await stop()
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000});await run();await waitForShip();checkTransparent(await snapshot(),288,64);await stage.click({position:{x:100,y:80}});const replay=await key('Space');checkTransparent(replay,288,104);console.log('DRAFT_REPLAY',JSON.stringify(replay));await stop()
const opaque=await start(student.replace('((64, 64), pygame.SRCALPHA)','((64, 64))'));assert.deepEqual(opaque.corner,[0,0,0,255]);assert.deepEqual(opaque.lineThroughTransparent,[0,0,0,255]);console.log('NEGATIVE_OPAQUE',JSON.stringify(opaque));await stop()
const stationary=await start(student.replace('ship = make_ship(thruster)\n        screen.fill','pass  # no refresh\n        screen.fill'))
const notSwitched=await key('Space');assert.equal(notSwitched.boost.n,stationary.boost.n);console.log('NEGATIVE_TOGGLE_NOT_REDRAWN',JSON.stringify(notSwitched));await stop()
const restored=await start(student);checkTransparent(restored,288,64);checkTransparent(await key('Space'),288,104);await stop();console.log('REAL_RESTORED_SHIP REVIEW_REQUIRED')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u4-ship-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
