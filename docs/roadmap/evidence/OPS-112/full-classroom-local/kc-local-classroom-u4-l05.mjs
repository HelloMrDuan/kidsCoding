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


await open('P1-U4-L05')
await checkGates('P1-U4-L05')
const original=fixture.find(x=>x.id==='P1-U4-L05').reference
const student=original.replace('label(count_events(events), 64)','label(count_events(events), 64)\n        label(f"Collision summary: {events.count(\'hit\')} hits", 108)')
assert.notEqual(student,original)
const stage=page.locator('canvas')
const snapshot=()=>stage.evaluate(c=>{
 const ctx=c.getContext('2d')
 const hash=(x,y,w,h)=>{let v=2166136261;for(const n of ctx.getImageData(x,y,w,h).data)v=Math.imul(v^n,16777619);return (v>>>0).toString(16)}
 return {count:hash(0,60,640,35),summary:hash(0,104,640,35)}
})
const waitForStage=()=>page.waitForFunction(()=>{const c=document.querySelector('canvas');if(!c)return false;const d=c.getContext('2d').getImageData(0,0,1,1).data;return d[0]===13&&d[1]===23&&d[2]===47},{},{timeout:60000})
const stop=async()=>{await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:30000})}
const start=async(source)=>{if(source!==null)await change(source);await run();await waitForStage();await stage.click({position:{x:100,y:80}});assert.equal(await stage.evaluate(c=>document.activeElement===c),true);return snapshot()}
const key=async(k)=>{await page.keyboard.press(k);await page.waitForTimeout(160);return snapshot()}
const sequence=async(keys)=>{const samples=[];for(const k of keys)samples.push(await key(k));return samples}
const full=async(source,tag)=>{
 const empty=await start(source)
 const first=await sequence(['1','2','2','3','4'])
 assert.equal(first[0].summary,empty.summary);assert.notEqual(first[1].summary,empty.summary);assert.notEqual(first[2].summary,first[1].summary);assert.equal(first[3].summary,first[2].summary);assert.equal(first[4].summary,first[2].summary)
 assert.equal(new Set([empty.count,...first.map(s=>s.count)]).size,6)
 const ignored=await key('9');assert.deepEqual(ignored,first[4])
 await stage.screenshot({path:'/tmp/kc-u4-events-a-'+tag+'.png'})
 assert.deepEqual(await key('c'),empty)
 const second=await sequence(['1','2','3','3'])
 assert.equal(second[3].summary,first[1].summary);assert.notEqual(second[3].count,first[4].count);assert.notEqual(second[3].count,second[2].count)
 await stage.screenshot({path:'/tmp/kc-u4-events-b-'+tag+'.png'})
 assert.deepEqual(await key('c'),empty)
 assert.deepEqual(await sequence(['1','2','3','3']),second)
 assert.deepEqual(await key('c'),empty)
 console.log('REAL_ANONYMOUS_SEQUENCES_CLEAR',tag,JSON.stringify({empty,first,ignored,second}))
 await stop();return {empty,first,second}
}
const correct=await full(student,'original')
await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
const replay=await full(null,'draft');assert.deepEqual(replay,correct);console.log('DRAFT_REPLAY')
await start(student.replace('pygame.K_2: "hit"','pygame.K_2: "start"'));const wrong=await sequence(['1','2','2','3','4']);assert.equal(wrong[4].summary,correct.empty.summary);assert.notEqual(wrong[4].count,correct.first[4].count);console.log('NEGATIVE_HIT_MAPPING',JSON.stringify(wrong[4]));await stop()
await start(student.replace('events.clear()','pass  # do not clear'));const bad=await sequence(['1','2','2','3','4']);assert.deepEqual(await key('c'),bad[4]);assert.notDeepEqual(bad[4],correct.empty);console.log('NEGATIVE_CLEAR',JSON.stringify(bad[4]));await stop()
const restored=await full(student,'restored');assert.deepEqual(restored,correct)
assert.deepEqual(await start(null),correct.empty);await stop();console.log('FRESH_SESSION_ZERO REVIEW_REQUIRED')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-u4-events-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
