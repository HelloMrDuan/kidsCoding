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

await open('P1-U3-L03')
await checkGates('P1-U3-L03')
const original=fixture.find(x=>x.id==='P1-U3-L03').reference
const student=original.replace('x += 300 * direction * dt','x += 480 * direction * dt')
 .replace('"left-up": (pygame.KEYUP, pygame.K_LEFT),','"left-up": (pygame.KEYUP, pygame.K_LEFT),\n    "space-down": (pygame.KEYDOWN, pygame.K_SPACE),')
 .replace('trace = []','trace = []\n    shots = []')
 .replace('held.add(event.key)','held.add(event.key)\n                    if event.key == pygame.K_SPACE:\n                        shots.append([round(x), 154])')
 .replace('pygame.display.flip()','for shot in shots:\n                shot[1] -= 6\n                pygame.draw.circle(screen, (255, 240, 77), shot, 3)\n            pygame.display.flip()')
assert.notEqual(student,original)
const pixels=()=>page.locator('canvas').evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 function count(rgb){let minX=c.width,maxX=-1,minY=c.height,maxY=-1,n=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(d[i]===rgb[0]&&d[i+1]===rgb[1]&&d[i+2]===rgb[2]){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);n++}}return n?{x:Math.round((minX+maxX+1)/2),y:Math.round((minY+maxY+1)/2),n,bounds:[minX,minY,maxX,maxY]}:null}
 const ship=count([81,208,186]);if(ship)ship.x=Math.round((ship.bounds[0]+ship.bounds[2])/2);return {ship,shot:count([255,240,77])}
})

await change(student)
await run()
const stage=page.locator('canvas')
await page.waitForFunction(()=>{const c=document.querySelector('canvas');return c&&c.getContext('2d').getImageData(320,168,1,1).data[1]===208},{},{timeout:60000})
assert.equal((await pixels()).ship.x,320)
await stage.click({position:{x:100,y:80}})
assert.equal(await stage.evaluate(c=>document.activeElement===c),true)
await page.keyboard.down('ArrowRight')
await page.waitForFunction(()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,154,640,37).data;for(let i=0;i<d.length;i+=4)if(d[i]===81&&d[i+1]===208&&d[i+2]===186&&((i/4)%640)>365)return true;return false},{},{timeout:30000})
await page.keyboard.up('ArrowRight')
await page.waitForTimeout(150)
const parked=await pixels()
await page.waitForTimeout(200)
assert.equal((await pixels()).ship.x,parked.ship.x)
console.log('REAL_KEY_MOVE_RELEASE',JSON.stringify(parked))
await page.keyboard.press('Space')
await page.waitForFunction(()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,640,154).data;for(let i=0;i<d.length;i+=4)if(d[i]===255&&d[i+1]===240&&d[i+2]===77)return true;return false},{},{timeout:30000})
const first=await pixels();assert.equal(first.shot.x,parked.ship.x)
await page.waitForTimeout(85)
const second=await pixels();assert.ok(second.shot&&second.shot.y<first.shot.y);assert.equal(second.shot.x,first.shot.x)
console.log('REAL_SPACE_MOVING_DOT',JSON.stringify({first,second}))
await page.keyboard.down('ArrowLeft');await page.waitForTimeout(100)
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.waitForTimeout(200);const blurred=await pixels()
await page.waitForTimeout(200);assert.equal((await pixels()).ship.x,blurred.ship.x)
await page.keyboard.up('ArrowLeft')
console.log('REAL_ELEMENT_BLUR',JSON.stringify(blurred))
await page.getByTestId('p0-unit-stop').click()
await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:30000})
await run();await page.waitForFunction(()=>{const c=document.querySelector('canvas');return c&&c.getContext('2d').getImageData(320,168,1,1).data[1]===208},{},{timeout:60000})
const fresh=await pixels();assert.equal(fresh.ship.x,320);assert.equal(fresh.shot,null);await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0)
console.log('REAL_STOP_RESTART',JSON.stringify(fresh))
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-l03-live-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
