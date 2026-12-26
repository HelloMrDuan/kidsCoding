import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json'),{chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const entries=JSON.parse(fs.readFileSync('/tmp/kc-edge-acceptance-batch/playback/u1-private-index-entries.json')),files=new Map(entries.map(x=>[x.audioKey,x.file]))
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 await page.addInitScript(()=>{const Real=window.Audio;window.__audios=[];window.Audio=function(src){const a=new Real(src);window.__audios.push(a);return a};window.Audio.prototype=Real.prototype})
 for(const id of ['P1-U1-L01','P1-U1-L02','P1-U1-L03','P1-U1-L04','P1-U1-L05','P1-U1-L06','P1-U1-PROJECT']){
  const url=id.endsWith('PROJECT')?'/learn/practice/unit/P1-U1':'/learn/python-lab/'+id
  await page.goto('http://127.0.0.1:3037'+url,{timeout:120000});await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
  const b=page.getByTestId('p0-unit-intro-audio');assert.ok(await b.isEnabled())
  await b.click();await page.waitForFunction(f=>document.querySelector('[data-testid=p0-unit-intro-audio]')?.dataset.readaloudState==='playing'&&window.__audios.some(a=>new URL(a.currentSrc||a.src,location.href).pathname===f&&!a.paused&&a.currentTime>.15),files.get(id+'/recap'),{timeout:30000})
  assert.equal(await b.getAttribute('data-audio-source'),'static')
  await b.click();assert.equal(await b.getAttribute('data-readaloud-state'),'stopped')
  assert.equal(await page.evaluate(()=>window.__audios.filter(a=>!a.paused&&!a.ended).length),0)
  console.log('REAL_STATIC_PLAY_STOP',id)
 }
 console.log('Seven actual P1 U1 classroom entries: six lessons and project; local-only, not physical hearing or released.')
}finally{await browser.close()}
