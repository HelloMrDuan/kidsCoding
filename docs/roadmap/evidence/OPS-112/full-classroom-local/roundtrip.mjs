import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const fixture=JSON.parse(fs.readFileSync('/tmp/kc-runtime-recovery/learner-inputs/cases-current.json'))
try{
const page=await browser.newPage({viewport:{width:1440,height:900}})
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
  await page.getByTestId('p0-unit-feedback').filter({hasText:'本关通过'}).waitFor({timeout:60000})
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
await open('P1-U3-L01');console.log('OPEN A');const a=await owner(),before=await progress();await checkGates('P1-U3-L01');await save('98, 76, 54')
await page.getByTestId('practice-item-P1-U3-L01').getByRole('link',{name:/继续编辑作品/}).click()
await page.getByTestId('p0-unit-classroom').waitFor({timeout:30000});assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
await run();await page.waitForFunction(()=>!document.querySelector('[data-testid="p0-unit-finish"]').disabled,{},{timeout:60000});assert.deepEqual(await pixel(),[98,76,54,255])
await page.screenshot({path:'/tmp/kc-local-classroom-desktop.png'});console.log('A_REOPEN',await pixel())
const b='guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
await page.context().addCookies([{name:'kc_guest_id',value:b.slice(6),url:origin,httpOnly:true,sameSite:'Lax'}])
await page.goto(portfolio);await page.getByTestId('practice-portfolio').waitFor({timeout:60000});await page.waitForTimeout(800);assert.equal(await owner(),b);assert.equal(await page.getByTestId('practice-item-P1-U3-L01').count(),0)
console.log('B_CANNOT_SEE_A')
await page.setViewportSize({width:768,height:1024});await open('P1-U3-L01')
await checkGates('P1-U3-L01');await save('20, 30, 40')
await page.getByTestId('practice-item-P1-U3-L01').getByRole('link',{name:/继续编辑作品/}).click();await page.getByTestId('p0-unit-classroom').waitFor()
await run();await page.waitForFunction(()=>!document.querySelector('[data-testid="p0-unit-finish"]').disabled,{},{timeout:60000});assert.deepEqual(await pixel(),[20,30,40,255]);await page.screenshot({path:'/tmp/kc-local-classroom-tablet.png'})
await page.context().addCookies([{name:'kc_guest_id',value:a.slice(6),url:origin,httpOnly:true,sameSite:'Lax'}])
await page.goto(portfolio);await page.getByTestId('practice-item-P1-U3-L01').waitFor({timeout:60000});assert.equal(await owner(),a)
await page.getByTestId('practice-item-P1-U3-L01').getByRole('link',{name:/继续编辑作品/}).click();await page.setViewportSize({width:375,height:812})
await page.getByTestId('p0-unit-classroom').waitFor();await page.getByTestId('p0-unit-tab-code').click();await run()
await page.waitForFunction(()=>!document.querySelector('[data-testid="p0-unit-finish"]').disabled,{},{timeout:60000});assert.deepEqual(await pixel(),[98,76,54,255]);await page.screenshot({path:'/tmp/kc-local-classroom-mobile.png'})
assert.deepEqual(await progress(),before);console.log('A_B_A',await pixel(), 'progress unchanged', JSON.stringify(before))
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page.screenshot({path:'/tmp/kc-local-classroom-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
