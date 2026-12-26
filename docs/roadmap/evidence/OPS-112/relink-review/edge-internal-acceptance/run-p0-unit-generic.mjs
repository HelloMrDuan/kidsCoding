import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const repo=process.env.CODE_REPO,require=createRequire(repo+'/apps/web/package.json'),{chromium}=require('playwright')
const unit=process.env.CHECK_UNIT;assert.ok(['P0-U3','P0-U4'].includes(unit))
const entries=JSON.parse(fs.readFileSync(process.env.PRIVATE_INDEX_ENTRIES)),files=new Map(entries.map(x=>[x.audioKey,x.file]))
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
try{
 for(const id of [unit+'-L01',unit+'-PROJECT']){
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  await page.addInitScript(()=>{
   const Real=window.Audio;window.__audios=[];window.__speakCalls=0
   window.Audio=function(src){const a=new Real(src);window.__audios.push(a);return a};window.Audio.prototype=Real.prototype
   const speak=window.speechSynthesis.speak.bind(window.speechSynthesis);window.speechSynthesis.speak=(u)=>{window.__speakCalls++;return speak(u)}
  })
  const responses=[]
  page.on('response',r=>{if(r.url().includes('/private-edge-acceptance/'))responses.push([new URL(r.url()).pathname,r.status()])})
  const route=id.endsWith('PROJECT')?'/learn/practice/unit/'+unit:'/learn/python-lab/'+id
  await page.goto('http://127.0.0.1:3037'+route,{timeout:120000});await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
  for(const [testId,cue] of [['p0-unit-intro-audio','recap'],['p0-unit-story-audio','opening']]){
   const file=files.get(id+'/'+cue);assert.ok(file)
   const b=page.getByTestId(testId);assert.ok(await b.isEnabled());await b.click()
   await page.waitForFunction(({testId,file})=>document.querySelector('[data-testid="'+testId+'"]')?.dataset.readaloudState==='playing'&&window.__audios.some(a=>new URL(a.currentSrc||a.src,location.href).pathname===file&&!a.paused&&a.currentTime>.15),{testId,file},{timeout:30000})
   assert.equal(await b.getAttribute('data-audio-source'),'static');assert.ok(responses.some(([path,status])=>path===file&&[200,206,304].includes(status)))
   console.log('REAL_STATIC_PLAYING',id,cue)
   if(cue==='opening'){
    assert.equal(await page.getByTestId('p0-unit-intro-audio').getAttribute('data-readaloud-state'),'stopped')
    await b.click();assert.equal(await b.getAttribute('data-readaloud-state'),'stopped')
    assert.equal(await page.evaluate(()=>window.__audios.filter(a=>!a.paused&&!a.ended).length),0)
   }
  }
  assert.equal(await page.evaluate(()=>window.__speakCalls),0)
  console.log('REAL_STATIC_SWITCH_STOP',id,JSON.stringify(responses))
  await page.close()
 }
}finally{await browser.close()}
