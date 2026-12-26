import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join} from 'node:path'
import {createRequire} from 'node:module'
const repo=process.env.CODE_REPO
const require=createRequire(repo+'/apps/web/package.json'),{chromium}=require('playwright')
const entries=JSON.parse(fs.readFileSync(process.env.PRIVATE_INDEX_ENTRIES)),files=new Map(entries.map(x=>[x.audioKey,x.file]))
const base=process.env.BASE_URL||'http://127.0.0.1:3037'
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
async function newPage() {
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 await page.addInitScript(()=>{
  const Real=window.Audio;window.__audios=[];window.__speakCalls=0
  window.Audio=function(src){const a=new Real(src);window.__audios.push(a);return a}
  window.Audio.prototype=Real.prototype
  const realSpeak=window.speechSynthesis.speak.bind(window.speechSynthesis)
  window.speechSynthesis.speak=(u)=>{window.__speakCalls++;return realSpeak(u)}
 })
 return page
}
async function playOriginal(page,id,file,url) {
 const responses=[]
 page.on('response',r=>{if(new URL(r.url()).pathname===file)responses.push(r.status())})
 await page.goto(base+url,{timeout:120000})
 await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
 const b=page.getByTestId('p0-unit-intro-audio')
 assert.ok(await b.isEnabled())
 await b.click()
 await page.waitForFunction(f=>document.querySelector('[data-testid=p0-unit-intro-audio]')?.dataset.readaloudState==='playing'&&window.__audios.some(a=>new URL(a.currentSrc||a.src,location.href).pathname===f&&!a.paused&&a.currentTime>.15),file,{timeout:30000})
 assert.equal(await b.getAttribute('data-audio-source'),'static')
 assert.ok(responses.some(x=>[200,206,304].includes(x)),JSON.stringify(responses))
 await b.click()
 assert.equal(await b.getAttribute('data-readaloud-state'),'stopped')
 assert.equal(await page.evaluate(()=>window.__audios.filter(a=>!a.paused&&!a.ended).length),0)
 assert.equal(await page.evaluate(()=>window.__speakCalls),0)
 console.log('REAL_STATIC_PLAY_STOP',id,JSON.stringify(responses))
}
try{
 const id='P1-U1-PROJECT'
 let page=await newPage()
 try{await playOriginal(page,id,files.get(id+'/recap'),'/learn/practice/unit/P1-U1')}
 catch(e){console.log('PROJECT_ACTUAL_FAILURE',e.stack);process.exitCode=1}
 finally{await page.close().catch(()=>{})}
 const lesson='P1-U2-L01',file=files.get(lesson+'/recap'),url='/learn/python-lab/'+lesson
 assert.ok(file?.startsWith('/audio/coach/private-edge-acceptance/'))
 const duplicate=join(repo,'apps/web/public',file.replace(/^\//,'')),held=duplicate+'.temporarily-withheld'
 assert.ok(fs.existsSync(duplicate)&&!fs.existsSync(held))
 fs.renameSync(duplicate,held)
 try{
  page=await newPage()
  const responses=[]
  page.on('response',r=>{if(new URL(r.url()).pathname===file)responses.push(r.status())})
  await page.goto(base+url,{timeout:120000})
  await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
  const b=page.getByTestId('p0-unit-intro-audio');assert.ok(await b.isEnabled());await b.click()
  await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-intro-audio]')?.dataset.readaloudState==='failed',null,{timeout:30000})
  assert.ok(responses.includes(404),JSON.stringify(responses))
  assert.equal(await page.evaluate(()=>window.__speakCalls),0)
  console.log('MISSING_STATIC_ONLY_FILE_FAILED_WITHOUT_FALLBACK',lesson,JSON.stringify(responses))
 }finally{fs.renameSync(held,duplicate);await page?.close().catch(()=>{})}
 page=await newPage()
 try{await playOriginal(page,lesson,file,url)}finally{await page.close().catch(()=>{})}
}finally{await browser.close()}
