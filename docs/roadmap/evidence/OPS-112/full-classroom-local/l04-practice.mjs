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


await open('P1-U3-L04')
await checkGates('P1-U3-L04')
const original=fixture.find(x=>x.id==='P1-U3-L04').reference
const student=original.replace('LAYOUT = ["..##..."]','LAYOUT = ["##..#.."]')
 .replace('if scene == "paddle":\n                ball.midbottom = paddle.centerx, paddle.top - 1','if scene in ("paddle", "left-paddle", "right-paddle"):\n                offset = {"paddle": 0, "left-paddle": -24, "right-paddle": 24}[scene]\n                ball.midbottom = paddle.centerx + offset, paddle.top - 1')
 .replace('ball.bottom = paddle.top\n                vy = -vy','ball.bottom = paddle.top\n                vx = round((ball.centerx - paddle.centerx) / 6)\n                vy = -vy')
assert.notEqual(student,original);assert.ok(student.length<=5000)
const pixels=()=>page.locator('canvas').evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 const sample=(x,y)=>Array.from(d.slice((y*c.width+x)*4,(y*c.width+x)*4+4))
 const bricks=Array.from({length:7},(_,col)=>({col,pixel:sample(80+80*col+32,64)})).filter(x=>x.pixel.join(',')==='253,166,97,255').map(x=>x.col)
 let minX=c.width,maxX=-1,minY=c.height,maxY=-1,count=0
 for(let y=40;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(d[i]===255&&d[i+1]===255&&d[i+2]===255){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);count++}}
 return {bricks,ball:count?{x:Math.round((minX+maxX+1)/2),y:Math.round((minY+maxY+1)/2),count,bounds:[minX,minY,maxX,maxY]}:null}
})
const scenario=async(label,scenes,bricks,score,vx,xy)=>{
 await page.getByTestId('p0-unit-input-scenes').fill(scenes.join(','))
 await page.getByTestId('p0-unit-experiment').click()
 await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
 const evidence={pixels:await pixels(),output:await page.getByTestId('p0-unit-stdout').textContent()}
 console.log('SCENARIO',label,JSON.stringify(evidence))
 assert.deepEqual(evidence.pixels.bricks,bricks)
 assert.ok(evidence.output.includes('score '+score+' | lives 3 | bricks '+bricks.length+' | vx '+vx+' |'))
 if(xy)assert.deepEqual([evidence.pixels.ball.x,evidence.pixels.ball.y],xy)
 assert.equal(await page.locator('iframe').count(),0)
}
await change(student)
await scenario('custom layout', ['serve','idle'],[0,1,4],0,3,[326,308])
await scenario('hit leftmost once', ['serve','hit','idle'],[1,4],10,0,[112,79])
await scenario('left paddle collision', ['serve','left-paddle','idle'],[0,1,4],0,-4,[292,314])
await scenario('right paddle collision', ['serve','right-paddle','idle'],[0,1,4],0,4,[348,314])
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
assert.ok((await page.locator('.cm-content').innerText()).includes('##..#..'))
await scenario('draft replay right', ['serve','right-paddle','idle'],[0,1,4],0,4,[348,314])
await change(student.replace('bricks.pop(hit)','pass'))
await scenario('negative brick not removed', ['serve','hit','idle'],[0,1,4],10,0,[112,79])
await change(student.replace('vx = round((ball.centerx - paddle.centerx) / 6)','vx = 0'))
await scenario('negative left angle', ['serve','left-paddle','idle'],[0,1,4],0,0,[296,314])
await scenario('negative right angle', ['serve','right-paddle','idle'],[0,1,4],0,0,[344,314])
await change(student)
await scenario('restored edge hit', ['serve','hit','idle'],[1,4],10,0,[112,79])
await scenario('restored angled bounce', ['serve','left-paddle','idle'],[0,1,4],0,-4,[292,314])
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.screenshot({path:'/tmp/kc-l04-practice.png'})
console.log('REVIEW_REQUIRED no automatic grade')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-l04-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
