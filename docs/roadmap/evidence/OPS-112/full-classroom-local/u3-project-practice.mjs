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


await open('P1-U3-PROJECT')
await checkGates('P1-U3-PROJECT')
const original=fixture.find(x=>x.id==='P1-U3-PROJECT').reference
const student=original.replace('LAYOUT = ["##...##", "..###..", "...#..."]','LAYOUT = [".#.#...", "..#...."]')
 .replace('PADDLE_WIDTH = 96','PADDLE_WIDTH = 64')
 .replace('(81, 208, 186), paddle','(123, 190, 255), paddle')
 .replace('if scene == "paddle":\n                ball.midbottom = paddle.centerx, paddle.top - 1','if scene in ("paddle", "edge-paddle"):\n                ball.midbottom = paddle.centerx + (30 if scene == "edge-paddle" else 0), paddle.top - 1')
assert.notEqual(student,original);console.log('student length',student.length);assert.ok(student.length<=5000)
const hard=student.replace('PADDLE_WIDTH = 64','PADDLE_WIDTH = 48')
const pixels=()=>page.locator('canvas').evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 const sample=(x,y)=>Array.from(d.slice((y*c.width+x)*4,(y*c.width+x)*4+4))
 const bricks=[]
 for(let row=0;row<3;row++)for(let col=0;col<7;col++)if(sample(112+80*col,64+25*row).join(',')==='253,166,97,255')bricks.push(row+':'+col)
 let width=0,left=-1,right=-1
 for(let x=0;x<640;x++){if(sample(x,330).join(',')==='123,190,255,255'){if(left<0)left=x;right=x;width++}}
 let minX=640,maxX=-1,minY=360,maxY=-1
 // Ball near paddle or border, no HUD pixels
 for(let y=100;y<360;y++)for(let x=0;x<640;x++){const i=(y*640+x)*4;if(d[i]===255&&d[i+1]===255&&d[i+2]===255){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}}
 return {bricks,paddle:{width,left,right},retry:sample(260,244).join(',')==='81,208,186,255',ball:maxX>=0?{x:Math.round((minX+maxX+1)/2),y:Math.round((minY+maxY+1)/2)}:null}
})
const layout=['0:1','0:3','1:2'],win=['serve','hit','hit','hit'],lose=['serve','miss','serve','miss','serve','miss']
const scenario=async(label,scenes,bricks,state,score,lives,width,vy=null,ballY=null)=>{
 await page.getByTestId('p0-unit-input-scenes').fill(scenes.join(','))
 await page.getByTestId('p0-unit-experiment').click()
 await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
 const evidence={pixels:await pixels(),output:await page.getByTestId('p0-unit-stdout').textContent()}
 console.log('SCENARIO',label,JSON.stringify(evidence))
 assert.deepEqual(evidence.pixels.bricks,bricks)
 assert.equal(evidence.pixels.paddle.width,width)
 assert.equal(evidence.pixels.retry,state==='win'||state==='lose')
 assert.ok(evidence.output.startsWith(state+' | score '+score+' | lives '+lives+' | bricks '+bricks.length+' |'))
 if(vy!==null)assert.ok(evidence.output.includes(' | vy '+vy+' |'))
 if(ballY!==null)assert.equal(evidence.pixels.ball.y,ballY)
 assert.equal(await page.locator('iframe').count(),0)
 return evidence
}
await change(student)
await scenario('no-op wait', ['idle','idle'],layout,'ready',0,3,64,-4,316)
const boundary=await scenario('serve hits wall', ['idle','serve','wall'],layout,'play',0,3,64,0,186)
assert.ok(boundary.output.includes(' | vx 4 |'))
await scenario('custom map full win', win,[],'win',30,3,64,4)
await scenario('custom map lose', lose,layout,'lose',0,0,64,4)
await scenario('retry after loss', [...lose,'retry'],layout,'ready',0,3,64,-4,316)
await scenario('easy edge catch', ['serve','edge-paddle','idle'],layout,'play',0,3,64,-4,314)
await change(hard)
await scenario('hard edge miss', ['serve','edge-paddle','idle'],layout,'play',0,3,48,4,325)
await scenario('hard retry', [...lose,'retry'],layout,'ready',0,3,48,-4,316)
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
await scenario('hard draft reopen', ['serve','edge-paddle','idle'],layout,'play',0,3,48,4,325)
await change(hard.replace('return bricks, vx, vy, 0, 3, "ready"','return bricks, vx, vy, 0, 3, "play"'))
await scenario('negative auto launch no input', ['idle','idle'],layout,'play',0,3,48,-4,308)
await change(hard.replace('score += 10','score += 20'))
await scenario('negative inflated full score', win,[],'win',60,3,48,4)
await change(student)
await scenario('restored custom full win', win,[],'win',30,3,64,4)
await scenario('restored retry', [...lose,'retry'],layout,'ready',0,3,64,-4,316)
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.screenshot({path:'/tmp/kc-u3-project-practice.png'})
console.log('REVIEW_REQUIRED local example tests, peer play and project submission not completed')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u3-project-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
