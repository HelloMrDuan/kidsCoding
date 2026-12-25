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
 console.log('SAVED',rgba)
}
await open('P1-U3-L01')
const a=await owner()
const aCookie=(await page.context().cookies(origin)).find(c=>c.name==='kc_guest_id')
const contextB=await browser.newContext()
const pageB=await contextB.newPage()
await pageB.goto(preview+'P1-U3-L01',{timeout:120000})
await pageB.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
const b=await pageB.evaluate(async()=> (await (await fetch('/api/lesson-draft-owner')).json()).owner)
const bCookie=(await contextB.cookies(origin)).find(c=>c.name==='kc_guest_id')
assert.ok(aCookie?.httpOnly&&bCookie?.httpOnly&&a!==b&&a==='guest:'+aCookie.value&&b==='guest:'+bCookie.value)
console.log('TWO_INDEPENDENT_SERVER_MINTED_TEST_GUESTS')
await contextB.close()
const seeded=await page.evaluate(([a,b])=>{
 const records=[[a,['G0-U1-L01','G1-U1-L01'],['lesson-01-forest-hello']],[b,['G0-U2-L01'],[]]]
 for(const [who,courses,lessons] of records){
  localStorage.setItem('kids-progress-owner-v1:'+encodeURIComponent(who)+':kc-progress',JSON.stringify({completedCourseIds:courses,completedLessonIds:lessons,stars:courses.length,currentLessonId:'lesson-01-forest-hello',badgeIds:[],cardIds:[],streakDays:1,completedProjectIds:[],projectSnapshots:[]}))
 }
 return Object.entries(localStorage).filter(([k])=>k.endsWith(':kc-progress')).sort()
},[a,b])
console.log('SYNTHETIC_PROGRESS_SEEDED',seeded.length)
await checkGates('P1-U3-L01');await save('98, 76, 54')
await page.getByTestId('practice-item-P1-U3-L01').getByRole('link',{name:/继续编辑作品/}).click()
await page.getByTestId('p0-unit-classroom').waitFor({timeout:30000})
assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
await run();await page.waitForFunction(()=>!document.querySelector('[data-testid="p0-unit-finish"]').disabled,{},{timeout:60000});assert.deepEqual(await pixel(),[98,76,54,255]);console.log('A_REOPENED')
// Run a fixed synthetic classroom program with a real visible frame and a
// non-cooperative loop, not an exploit or any remote target.
const loop='import asyncio\nimport pygame\npygame.init()\nscreen = pygame.display.set_mode((640, 360))\nscreen.fill((77, 88, 99))\npygame.display.flip()\nawait asyncio.sleep(0.25)\nwhile True:\n    pass'
await change(loop)
console.log('LOOP_EDIT',await page.locator('.cm-content').innerText());await run();console.log('LOOP_RUN')
await page.waitForFunction(()=>{const c=document.querySelector('canvas');return c&&c.getContext('2d').getImageData(0,0,1,1).data[0]===77},{},{timeout:60000})
assert.equal(await page.locator('iframe').count(),1)
console.log('A_RUNNING',await pixel())
await page.context().addCookies([{name:'kc_guest_id',value:bCookie.value,url:origin,httpOnly:true,sameSite:'Lax'}])
// Dispatch the browser focus revalidation event on the same document: no
// navigation/reload, and no direct owner setter.
await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]')?.dataset.phase==='recap'&&document.querySelectorAll('iframe').length===0,{},{timeout:60000})
assert.equal(await owner(),b)
assert.deepEqual(await pixel(),[0,0,0,0])
assert.equal(await page.getByTestId('p0-unit-stdout').textContent(),'等待运行')
console.log('B_RETIRED_A',await pixel(),await page.locator('iframe').count())
await page.waitForTimeout(1500)
assert.equal(await page.locator('iframe').count(),0)
assert.deepEqual(await pixel(),[0,0,0,0])
await page.goto(portfolio);await page.getByTestId('practice-portfolio').waitFor({timeout:60000});await page.waitForTimeout(800)
assert.equal(await page.getByTestId('practice-item-P1-U3-L01').count(),0)
console.log('B_CANNOT_SEE_A')
await page.context().addCookies([{name:'kc_guest_id',value:aCookie.value,url:origin,httpOnly:true,sameSite:'Lax'}])
await page.goto(portfolio);await page.getByTestId('practice-item-P1-U3-L01').waitFor({timeout:60000})
await page.getByTestId('practice-item-P1-U3-L01').getByRole('link',{name:/继续编辑作品/}).click()
await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
await run();await page.waitForFunction(()=>!document.querySelector('[data-testid="p0-unit-finish"]').disabled,{},{timeout:60000})
assert.deepEqual(await pixel(),[98,76,54,255])
const after=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.endsWith(':kc-progress')).sort())
assert.deepEqual(after,seeded)
console.log('A_RECOVERED',await pixel(),'EXACT_SEEDED_PROGRESS_UNCHANGED',after.length)
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e.name);await page.screenshot({path:'/tmp/kc-integration-0715/owner-error.png'}).catch(()=>{});throw Error('Local owner boundary test failed; see private original diagnostics only')}finally{await browser.close()}
