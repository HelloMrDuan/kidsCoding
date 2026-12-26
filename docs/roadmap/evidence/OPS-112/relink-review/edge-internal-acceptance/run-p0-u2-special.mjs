import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const repo=process.env.CODE_REPO,require=createRequire(repo+'/apps/web/package.json')
const {chromium}=require('playwright')
const entries=JSON.parse(fs.readFileSync(process.env.PRIVATE_INDEX_ENTRIES)),files=new Map(entries.map(x=>[x.audioKey,x.file]))
const id='P0-U2-L01',base=process.env.BASE_URL||'http://127.0.0.1:3037'
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 await page.addInitScript(()=>{
  const Real=window.Audio;window.__audios=[];window.__speakCalls=0
  window.Audio=function(src){const a=new Real(src);window.__audios.push(a);return a};window.Audio.prototype=Real.prototype
  const speak=window.speechSynthesis.speak.bind(window.speechSynthesis)
  window.speechSynthesis.speak=(u)=>{window.__speakCalls++;return speak(u)}
 })
 const responses=[]
 page.on('response',r=>{if(r.url().includes('/private-edge-acceptance/'))responses.push([new URL(r.url()).pathname,r.status()])})
 await page.goto(base+'/learn/python-lab/'+id,{timeout:120000});await page.getByTestId('p0-classroom').waitFor({timeout:60000})
 async function play(testId,cue) {
  const file=files.get(id+'/'+cue);assert.ok(file)
  const b=page.getByTestId(testId);assert.ok(await b.isEnabled())
  await b.click()
  await page.waitForFunction(({testId,file})=>document.querySelector('[data-testid="'+testId+'"]')?.dataset.readaloudState==='playing'&&window.__audios.some(a=>new URL(a.currentSrc||a.src,location.href).pathname===file&&!a.paused&&a.currentTime>.15),{testId,file},{timeout:30000})
  assert.equal(await b.getAttribute('data-audio-source'),'static');assert.ok(responses.some(([path,status])=>path===file&&[200,206,304].includes(status)))
  console.log('REAL_ORIGINAL_STATIC_PLAY',id,cue)
  return b
 }
 const recap=await play('p0-recap-audio','recap')
 const story=await play('p0-story-audio','opening')
 assert.equal(await recap.getAttribute('data-readaloud-state'),'stopped')
 const objectives=await play('p0-objectives-audio','objectives')
 assert.equal(await story.getAttribute('data-readaloud-state'),'stopped')
 await objectives.click();assert.equal(await objectives.getAttribute('data-readaloud-state'),'stopped')
 await page.getByTestId('p0-next-phase').click()
 await page.waitForFunction(()=>document.querySelector('[data-testid=p0-classroom]').dataset.phase==='concept')
 await play('p0-concept-audio','concept')
 await page.getByTestId('p0-next-phase').click()
 await page.waitForFunction(()=>document.querySelector('[data-testid=p0-classroom]').dataset.phase==='demo')
 assert.equal(await page.evaluate(()=>window.__audios.filter(a=>!a.paused&&!a.ended).length),0)
 await play('p0-demo-audio','demo')
 await page.getByTestId('p0-next-phase').click()
 await page.waitForFunction(()=>document.querySelector('[data-testid=p0-classroom]').dataset.phase==='gate')
 assert.equal(await page.evaluate(()=>window.__audios.filter(a=>!a.paused&&!a.ended).length),0)
 const task=await play('p0-task-audio','task-1/task')
 await page.getByTestId('p0-hint').click()
 await play('p0-audio-hint-1','task-1/hint-1')
 assert.equal(await task.getAttribute('data-readaloud-state'),'stopped')
 await page.getByTestId('p0-audio-hint-1').click()
 assert.equal(await page.evaluate(()=>window.__speakCalls),0)
 console.log('REAL_ORIGINAL_STATIC_PLAYBACK_LIFECYCLE',JSON.stringify(responses))
}finally{await browser.close()}
