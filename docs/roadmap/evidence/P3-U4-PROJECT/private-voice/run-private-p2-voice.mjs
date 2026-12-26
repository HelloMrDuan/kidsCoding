import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const repo=process.env.CODE_REPO,require=createRequire(repo+'/apps/web/package.json'),{chromium}=require('playwright')
const entries=JSON.parse(fs.readFileSync(process.env.PRIVATE_INDEX_ENTRIES)),files=new Map(entries.map(x=>[x.audioKey,x.file]))
const ids=[...Array.from({length:6},(_,i)=>'P3-U4-L0'+(i+1)),'P3-U4-PROJECT']
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
let completed=0,plays=0,runtime=0
try{
 for(const id of ids){
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  try{
   await page.addInitScript(()=>{
    const Real=window.Audio;window.__audios=[];window.__speakCalls=0
    window.Audio=function(src){const a=new Real(src);window.__audios.push(a);return a};window.Audio.prototype=Real.prototype
    const speak=window.speechSynthesis.speak.bind(window.speechSynthesis);window.speechSynthesis.speak=(u)=>{window.__speakCalls++;return speak(u)}
   })
   const responses=[]
   page.on('response',r=>{if(r.url().includes('/private-edge-acceptance/'))responses.push([new URL(r.url()).pathname,r.status()])})
   page.on('pageerror',e=>console.log('PAGE_ERROR',id,e.message))
   await page.goto('http://127.0.0.1:3037/learn/python-local-preview/'+id,{timeout:120000})
   await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
   const play=async(testId,cue)=>{
    const file=files.get(id+'/'+cue);assert.ok(file)
    const b=page.getByTestId(testId);assert.ok(await b.isEnabled());await b.click()
    await page.waitForFunction(({testId,file})=>document.querySelector('[data-testid="'+testId+'"]')?.dataset.readaloudState==='playing'&&window.__audios.some(a=>new URL(a.currentSrc||a.src,location.href).pathname===file&&!a.paused&&a.currentTime>.15),{testId,file},{timeout:30000})
    assert.equal(await b.getAttribute('data-audio-source'),'static');assert.ok(responses.some(([path,status])=>path===file&&[200,206,304].includes(status)))
    plays++;console.log('REAL_STATIC_PLAY',id,cue);return b
   }
   const active=()=>page.evaluate(()=>window.__audios.filter(a=>!a.paused&&!a.ended).length)
   const recap=await play('p0-unit-intro-audio','recap'),story=await play('p0-unit-story-audio','opening')
   assert.equal(await recap.getAttribute('data-readaloud-state'),'stopped');await story.click();assert.equal(await active(),0)
   await page.getByTestId('p0-unit-continue').click();await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='demo')
   await play('p0-unit-intro-audio','demo')
   if(id==='P3-U4-L06'){
    await page.waitForFunction(()=>{const b=document.querySelector('[data-testid=p0-unit-run]');return b&&!b.disabled},null,{timeout:60000})
    const audioActive=(await active())>0
    await page.getByTestId('p0-unit-run').click()
    await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-stdout]')?.textContent.includes('今日任务：2 项，已完成 1 项；到期提醒：2 条'),null,{timeout:60000})
    await page.waitForFunction(()=>{const b=document.querySelector('[data-testid=p0-unit-continue]');return b&&!b.disabled},null,{timeout:60000})
    assert.ok(audioActive);assert.equal(await page.getByTestId('python-drawing-canvas').locator('line').count(),4);assert.equal(await page.getByTestId('python-drawing-canvas').locator('polygon').count(),2);runtime++;console.log('REAL_PYTHON_SYNTHETIC_EFFICIENCY',id,'audio_active_when_run_clicked',audioActive)
   }
   await page.getByTestId('p0-unit-continue').click();await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='gate')
   assert.equal(await active(),0)
   const task=await play('p0-unit-task-audio','gate-1/task')
   await page.getByRole('button',{name:'看第 1 层提示'}).click()
   const hint=await play('p0-unit-hint-1-audio','gate-1/hint-1')
   assert.equal(await task.getAttribute('data-readaloud-state'),'stopped');await hint.click();assert.equal(await active(),0);assert.equal(await page.evaluate(()=>window.__speakCalls),0)
   completed++;console.log('ROUTE_LIFECYCLE_PASS',id,JSON.stringify(responses))
  }finally{await page.close().catch(()=>{})}
 }
 console.log(JSON.stringify({prototypeRoutes:completed,actualStaticPlaybacks:plays,actualRepresentativePythonRuntime:runtime,speechFallback:0,localOnly:true,productionApproved:false}))
}finally{await browser.close()}
