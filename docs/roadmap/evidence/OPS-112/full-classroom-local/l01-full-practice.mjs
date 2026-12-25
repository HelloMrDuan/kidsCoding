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


await open('P1-U3-L01')
const before=await progress()
await checkGates('P1-U3-L01')
const original=fixture.find(x=>x.id==='P1-U3-L01').reference
const rectangle=original.replace('BACKGROUND = (16, 32, 64)','BACKGROUND = (44, 72, 96)')
const student=rectangle.replace('pygame.draw.rect(screen, (81, 208, 186), (20 + frame % 580, 166, 40, 28))','pygame.draw.circle(screen, (81, 208, 186), (34 + frame % 570, 180), 14)')
assert.notEqual(student,rectangle)
const pixels=()=>page.locator('canvas').evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 const sample=(x,y)=>Array.from(d.slice((y*c.width+x)*4,(y*c.width+x)*4+4))
 let minX=c.width,maxX=-1,minY=c.height,maxY=-1,n=0
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(d[i]===81&&d[i+1]===208&&d[i+2]===186){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);n++}}
 return {background:sample(0,0),shape:n?{x:Math.round((minX+maxX+1)/2),y:Math.round((minY+maxY+1)/2),n,bounds:[minX,minY,maxX,maxY],corner:sample(minX,minY)}:null}
})
const bounded=async(label,frames,command='')=>{
 await page.getByTestId('p0-unit-input-frames').fill(String(frames))
 await page.getByTestId('p0-unit-input-command').fill(command)
 await page.getByTestId('p0-unit-experiment').click()
 await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
 const evidence={pixels:await pixels(),output:await page.getByTestId('p0-unit-stdout').textContent()}
 console.log('SCENARIO',label,JSON.stringify(evidence));assert.equal(await page.locator('iframe').count(),0);assert.deepEqual(evidence.pixels.background,[44,72,96,255])
 return evidence
}
const checkCircle=(r,x)=>{assert.equal(r.pixels.shape.x,x);assert.equal(r.pixels.shape.y,180);assert.ok(r.pixels.shape.n>550&&r.pixels.shape.n<650);assert.deepEqual(r.pixels.shape.corner,[44,72,96,255])}
await change(rectangle)
const rect=await bounded('negative changed color but square',1);assert.equal(rect.pixels.shape.n,1120);assert.deepEqual(rect.pixels.shape.corner,[81,208,186,255])
await change(student)
const first=await bounded('first circle',1);checkCircle(first,34)
const third=await bounded('third circle same color',3);checkCircle(third,36);assert.equal(third.pixels.shape.n,first.pixels.shape.n)
const quit=await bounded('QUIT before second frame',3,'quit');checkCircle(quit,34);assert.match(quit.output,/frames 1 \| quit/)
await page.getByTestId('p0-unit-input-frames').fill('120')
await page.getByTestId('p0-unit-input-command').fill('')
await page.getByTestId('p0-unit-run').click()
const stage=page.locator('canvas')
await page.waitForFunction(()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,166,640,28).data;for(let i=0;i<d.length;i+=4)if(d[i]===81&&d[i+1]===208&&d[i+2]===186&&(i/4%640)>65)return true;return false},{},{timeout:60000})
await stage.click({position:{x:100,y:80}});assert.equal(await stage.evaluate(c=>document.activeElement===c),true)
await page.keyboard.press('Escape')
await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
const end=await page.getByTestId('p0-unit-stdout').textContent()
const m=end.match(/frames (\d+) \| quit/);assert.ok(m&&Number(m[1])<120);assert.equal(await page.locator('iframe').count(),0)
console.log('REAL_ESCAPE',end,JSON.stringify(await pixels()))
const fresh=await bounded('fresh from left after Escape',1);checkCircle(fresh,34)
await page.getByTestId('p0-unit-finish').waitFor({timeout:60000})
await page.waitForFunction(()=>!document.querySelector('[data-testid=p0-unit-finish]').disabled,{},{timeout:30000})
await page.getByTestId('p0-unit-finish').click()
await page.getByRole('heading',{name:'我的作品已保存',exact:true}).waitFor({timeout:10000})
await page.getByRole('link',{name:'本机作品夹'}).click()
await page.getByTestId('practice-item-P1-U3-L01').waitFor({timeout:60000})
await page.getByTestId('practice-item-P1-U3-L01').getByRole('link',{name:/继续编辑作品/}).click()
await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
await page.getByTestId('p0-unit-run').click()
await page.waitForFunction(()=>!document.querySelector('[data-testid=p0-unit-finish]').disabled,{},{timeout:60000})
checkCircle({pixels:await pixels()},34)
assert.deepEqual(await progress(),before)
await page.screenshot({path:'/tmp/kc-l01-full-practice.png'})
console.log('REAL_SAVED_CIRCLE_REOPEN',JSON.stringify(await pixels()),'formal progress unchanged')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-l01-full-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
