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
const scenario=async(label,keys,expX,trace,expShot)=>{
 await page.getByTestId('p0-unit-input-start_x').fill('320')
 await page.getByTestId('p0-unit-input-keys').fill(keys.join(','))
 await page.getByTestId('p0-unit-experiment').click()
 await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
 const evidence={pixels:await pixels(),output:await page.getByTestId('p0-unit-stdout').textContent()}
 console.log('SCENARIO',label,JSON.stringify(evidence))
 assert.equal(evidence.pixels.ship.x,expX)
 assert.equal(evidence.output.trim(),'x '+expX+' | steps '+trace)
 if(expShot)assert.deepEqual([evidence.pixels.shot.x,evidence.pixels.shot.y],expShot)
 else assert.equal(evidence.pixels.shot,null)
 assert.equal(await page.locator('iframe').count(),0)
}
await change(original)
await scenario('original speed', ['right-down','none'],330,'325,330',null)
await change(student)
await scenario('student speed480', ['right-down','none'],336,'328,336',null)
await scenario('space fire', ['right-down','none','right-up','space-down'],336,'328,336,336,336',[336,148])
await scenario('light travels up', ['right-down','none','right-up','space-down','none','none'],336,'328,336,336,336,336,336',[336,136])
await scenario('focus releases direction', ['right-down','none','focus-lost','none','left-down','left-up'],328,'328,336,336,336,328,328',null)
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
assert.ok((await page.locator('.cm-content').innerText()).includes('shots.append'))
await scenario('saved draft fire replay', ['right-down','none','right-up','space-down','none','none'],336,'328,336,336,336,336,336',[336,136])
// negative: speed changes alone are not the authored firing exercise
await change(student.replace('shots.append([round(x), 154])','pass'))
await scenario('no firing negative', ['right-down','none','right-up','space-down','none','none'],336,'328,336,336,336,336,336',null)
// negative: stationary shot is not a moving shot
await change(student.replace('shot[1] -= 6','shot[1] -= 0'))
await scenario('stationary shot negative', ['right-down','none','right-up','space-down','none','none'],336,'328,336,336,336,336,336',[336,154])
await change(student)
await scenario('restored moving shot', ['right-down','none','right-up','space-down','none','none'],336,'328,336,336,336,336,336',[336,136])
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.screenshot({path:'/tmp/kc-l03-practice.png'})
console.log('REVIEW_REQUIRED no automatic grade')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-l03-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
