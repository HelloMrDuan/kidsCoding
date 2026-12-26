import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const dir='/tmp/kc-edge-acceptance-batch/playback'
const entries=JSON.parse(fs.readFileSync(dir+'/private-index-entries.json'))
const files=new Map(entries.map(e=>[e.audioKey,e.file]))
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 await page.addInitScript(()=>{
  const Real=window.Audio
  window.__internalAudio=[]
  window.__events=[]
  window.Audio=function(src){const a=new Real(src);window.__internalAudio.push(a);for(const event of ['playing','pause','ended','error'])a.addEventListener(event,()=>window.__events.push({event,src:new URL(a.currentSrc||a.src,location.href).pathname}));return a}
  window.Audio.prototype=Real.prototype
 })
 await page.goto('http://127.0.0.1:3037/learn/python-lab/P1-U1-L01',{timeout:120000})
 await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
 const responses=[];page.on('response',r=>{if(r.url().includes('/private-edge-acceptance/'))responses.push([new URL(r.url()).pathname,r.status()])})
 const play=async(testId,key)=>{
  const b=page.getByTestId(testId);await b.waitFor();assert.ok(await b.isEnabled())
  await b.click();await page.waitForFunction(({id,file})=>document.querySelector('[data-testid="'+id+'"]')?.dataset.readaloudState==='playing'&&window.__internalAudio.some(a=>new URL(a.currentSrc||a.src,location.href).pathname===file&&a.currentTime>.15&&!a.paused),{id:testId,file:files.get('P1-U1-L01/'+key)},{timeout:30000})
  assert.equal(await b.getAttribute('data-audio-source'),'static')
  console.log('REAL_STATIC_AUDIO_PLAYING',key)
  return b
 }
 const recap=await play('p0-unit-intro-audio','recap')
 await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-intro-audio]').dataset.readaloudState==='ended',{},{timeout:30000});console.log('REAL_NATURAL_END recap')
 const story=await play('p0-unit-story-audio','opening')
 const goals=await play('p0-unit-goals-audio','objectives')
 assert.equal(await story.getAttribute('data-readaloud-state'),'stopped')
 await goals.click();assert.equal(await goals.getAttribute('data-readaloud-state'),'stopped')
 console.log('REAL_NEW_CLIP_STOPS_PREVIOUS_AND_TOGGLE_STOPS')
 await page.getByTestId('p0-unit-continue').click()
 await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='demo')
 await play('p0-unit-intro-audio','demo')
 await page.getByTestId('p0-unit-continue').click()
 await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='gate')
 assert.equal(await page.evaluate(()=>window.__internalAudio.filter(a=>!a.paused&&!a.ended).length),0)
 await play('p0-unit-task-audio','gate-1/task')
 await page.getByRole('button',{name:'看第 1 层提示'}).click()
 await play('p0-unit-hint-1-audio','gate-1/hint-1')
 assert.equal(await page.getByTestId('p0-unit-task-audio').getAttribute('data-readaloud-state'),'stopped')
 await page.getByTestId('p0-unit-hint-1-audio').click()
 assert.ok(responses.length>=6 && responses.every(x=>[200,206,304].includes(x[1])))
 console.log('REAL_STATIC_FILES_HTTP',JSON.stringify(responses))
 console.log('REAL_CLASSROOM_AUDIO_LIFECYCLE; browser decode/play status, not physical listening or production release')
}finally{await browser.close()}
