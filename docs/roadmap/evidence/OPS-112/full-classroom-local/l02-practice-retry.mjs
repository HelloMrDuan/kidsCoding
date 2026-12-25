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
const pixel=()=>page.locator('canvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(0,0,1,1).data))
const save=async(color)=>{
 const c=fixture.find(x=>x.id==='P1-U3-L01')
 await change(c.reference.replace('16, 32, 64',color));await run()
 await page.getByTestId('p0-unit-finish').waitFor({timeout:60000})
 await page.waitForFunction(()=>!document.querySelector('[data-testid="p0-unit-finish"]').disabled,{},{timeout:60000})
 assert.equal(await page.locator('iframe').count(),0)
 const rgba=color.split(',').map(Number).concat(255)
 assert.deepEqual(await pixel(),rgba)
 await page.getByTestId('p0-unit-finish').click();await page.getByTestId('p0-unit-classroom').filter({has:page.getByText('我的作品已保存',{exact:true})}).waitFor({timeout:10000}).catch(()=>{})
 await page.getByRole('link',{name:'本机作品夹'}).click()
 await page.getByTestId('practice-item-P1-U3-L01').waitFor({timeout:60000})
 console.log('SAVED',await owner(),rgba)
}

await open('P1-U3-L02')
await checkGates('P1-U3-L02')
const original=fixture.find(x=>x.id==='P1-U3-L02').reference
const student=original.replace('vx = globals().get("speed", 200)','vx = globals().get("speed", 100)\n    y, vy = 180, 100')
 .replace('x, vx = move_ball(x, vx, dt)','x, vx = move_ball(x, vx, dt)\n            y += vy * dt\n            if y <= RADIUS:\n                y, vy = RADIUS, abs(vy)\n            elif y >= HEIGHT - RADIUS:\n                y, vy = HEIGHT - RADIUS, -abs(vy)')
 .replace('(round(x), 180)', '(round(x), round(y))')
 .replace('| vx {vx}', '| vx {vx} | y {y:.1f} | vy {vy}')
assert.notEqual(student,original)
const center=()=>page.locator('canvas').evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 let minX=c.width,maxX=-1,minY=c.height,maxY=-1,count=0;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
  const i=(y*c.width+x)*4;
  if(d[i]===253&&d[i+1]===202&&d[i+2]===102){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);count++}
 }
 return count?{x:Math.round((minX+maxX+1)/2),y:Math.round((minY+maxY+1)/2),count,bounds:[minX,minY,maxX,maxY]}:null
})
const scenario=async(label,start_x,speed,frames,expected)=>{
 for(const [key,val] of Object.entries({start_x,speed,step_ms:50,frames}))await page.getByTestId('p0-unit-input-'+key).fill(String(val))
 await page.getByTestId('p0-unit-experiment').click()
 await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
 const evidence={center:await center(),output:await page.getByTestId('p0-unit-stdout').textContent()}
 console.log('SCENARIO',label,JSON.stringify(evidence))
 assert.ok(evidence.center)
 assert.deepEqual([evidence.center.x,evidence.center.y],expected.slice(0,2))
 assert.ok(evidence.output.includes('vx '+expected[2]+' | y '+expected[1].toFixed(1)+' | vy '+expected[3]))
 assert.equal(await page.locator('iframe').count(),0)
}
await change(student)
await scenario('slower 10 frames',100,100,10,[150,230,100,100])
await scenario('right',628,100,2,[625,190,-100,100])
await scenario('left',12,-100,2,[15,190,100,100])
await scenario('bottom',100,100,36,[280,340,100,-100])
await scenario('top after bottom',100,100,104,[620,20,100,100])
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
assert.ok((await page.locator('.cm-content').innerText()).includes('y, vy = 180, 100'))
await scenario('draft replay',100,100,10,[150,230,100,100])
// Authored-example negatives: horizontal-only starter cannot satisfy vertical
// exercise; deliberately missing bottom reflection yields clipped circle.
await change(original)
for(const [key,val] of Object.entries({start_x:100,speed:100,step_ms:50,frames:10}))await page.getByTestId('p0-unit-input-'+key).fill(String(val))
await page.getByTestId('p0-unit-experiment').click()
await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
const flat=await center();assert.deepEqual([flat.x,flat.y],[150,180])
assert.ok(!(await page.getByTestId('p0-unit-stdout').textContent()).includes('| y '))
console.log('NEGATIVE horizontal-only',JSON.stringify(flat))
await change(student.replace('y, vy = HEIGHT - RADIUS, -abs(vy)','y, vy = y, vy'))
await page.getByTestId('p0-unit-input-frames').fill('36')
await page.getByTestId('p0-unit-experiment').click()
await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
const clipped=await center(),clipOut=await page.getByTestId('p0-unit-stdout').textContent()
assert.ok(clipped.count<308&&clipped.bounds[3]===359)
assert.ok(clipOut.includes('y 360.0 | vy 100'))
console.log('NEGATIVE bottom reflection removed',JSON.stringify(clipped),clipOut)
await change(student)
await scenario('restored',100,100,36,[280,340,100,-100])
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.screenshot({path:'/tmp/kc-l02-practice.png'})
console.log('REVIEW_REQUIRED: no formal pass or portfolio work auto-created')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-l02-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
