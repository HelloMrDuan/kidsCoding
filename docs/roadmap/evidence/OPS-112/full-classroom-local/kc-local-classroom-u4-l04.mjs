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


await open('P1-U4-L04')
await checkGates('P1-U4-L04')
const original=fixture.find(x=>x.id==='P1-U4-L04').reference
const student=original.replace('S save / N new game / L load / B try invalid JSON','S save / N new / L load / D delete / B invalid')
 .replace('elif event.key == pygame.K_n:', 'elif event.key == pygame.K_d:\n                saved = ""\n                status = "Save deleted"\n            elif event.key == pygame.K_n:')
 .replace('try:\n                    text = saved if event.key == pygame.K_l else "{broken"','if event.key == pygame.K_l and not saved:\n                    status = "No save"\n                    continue\n                try:\n                    text = saved if event.key == pygame.K_l else "{broken"')
assert.notEqual(student,original)
const stage=page.locator('canvas')
const snapshot=()=>stage.evaluate(c=>{
 const ctx=c.getContext('2d')
 const hash=(x,y,w,h)=>{let v=2166136261;for(const n of ctx.getImageData(x,y,w,h).data)v=Math.imul(v^n,16777619);return (v>>>0).toString(16)}
 return {state:hash(0,15,640,35),status:hash(0,55,640,35)}
})
const waitForStage=()=>page.waitForFunction(()=>{const c=document.querySelector('canvas');if(!c)return false;const d=c.getContext('2d').getImageData(0,0,1,1).data;return d[0]===13&&d[1]===23&&d[2]===47},{},{timeout:60000})
const stop=async()=>{await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:30000})}
const start=async(source)=>{if(source!==null)await change(source);await run();await waitForStage();await stage.click({position:{x:100,y:80}});assert.equal(await stage.evaluate(c=>document.activeElement===c),true);return snapshot()}
const key=async(k)=>{await page.keyboard.press(k);await page.waitForTimeout(220);return snapshot()}
const full=async(source,tag)=>{
 const initial=await start(source), saved=await key('s'), newGame=await key('n'), loaded=await key('l')
 assert.equal(saved.state,initial.state);assert.notEqual(newGame.state,initial.state);assert.equal(loaded.state,initial.state)
 const deleted=await key('d');assert.equal(deleted.state,loaded.state);assert.notEqual(deleted.status,loaded.status)
 const newAgain=await key('n');assert.equal(newAgain.state,newGame.state)
 const empty=await key('l');assert.equal(empty.state,newAgain.state);assert.notEqual(empty.status,newAgain.status);assert.notEqual(empty.status,deleted.status)
 await stage.screenshot({path:'/tmp/kc-u4-save-empty-'+tag+'.png'})
 const bad=await key('b');assert.equal(bad.state,empty.state);assert.notEqual(bad.status,empty.status)
 const emptyAgain=await key('l');assert.deepEqual(emptyAgain,empty)
 console.log('REAL_SAVE_DELETE_EMPTY_RESTORE',tag,JSON.stringify({initial,saved,newGame,loaded,deleted,newAgain,empty,bad,emptyAgain}))
 await stop();return {initial,newGame,empty}
}
const correct=await full(student,'original')
await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
const replay=await full(null,'draft');assert.deepEqual(replay,correct);console.log('DRAFT_REPLAY',JSON.stringify(replay))
await start(student.replace('saved = ""\n                status = "Save deleted"','status = "Save deleted"'))
await key('s');await key('d');await key('n');const stale=await key('l');assert.equal(stale.state,correct.initial.state);assert.notEqual(stale.state,correct.empty.state);console.log('NEGATIVE_DELETE_NOOP',JSON.stringify(stale));await stop()
await start(student.replace('status = "No save"\n                    continue','status = "No save"\n                    level, score, life = 5, 999, 0\n                    continue'))
await key('s');await key('d');await key('n');const corrupt=await key('l');assert.notEqual(corrupt.state,correct.newGame.state);assert.equal(corrupt.status,correct.empty.status);console.log('NEGATIVE_EMPTY_MUTATES_STATE',JSON.stringify(corrupt));await stop()
const restored=await full(student,'restored');assert.deepEqual(restored,correct)
const fresh=await start(null);const freshEmpty=await key('l');assert.equal(fresh.state,freshEmpty.state);assert.equal(freshEmpty.status,correct.empty.status);await stop();console.log('FRESH_SESSION_EMPTY',JSON.stringify(freshEmpty),'REVIEW_REQUIRED')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u4-save-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
