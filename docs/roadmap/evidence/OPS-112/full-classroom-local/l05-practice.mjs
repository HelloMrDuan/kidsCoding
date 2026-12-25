import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const fixture=JSON.parse(fs.readFileSync('/tmp/kc-runtime-recovery/learner-inputs/cases-current.json'))
let page;try{
page=await browser.newPage({viewport:{width:1440,height:900}})
await page.addInitScript(()=>{
 if(window.top!==window)return
 window.practiceAudio={pcm:[],peaks:[]}
 window.addEventListener('message',e=>{
  const m=e.data
  if(e.origin==='null'&&m?.kind==='PCM'&&m.buffer instanceof ArrayBuffer&&m.buffer.byteLength===2048){
   let peak=0;for(const n of new Int16Array(m.buffer))peak=Math.max(peak,Math.abs(n))
   window.practiceAudio.pcm.push(peak)
  }
 })
 const Native=window.AudioContext
 window.AudioContext=class extends Native{
  constructor(...args){
   super(...args)
   const context=this,monitor=this.createScriptProcessor(512,2,2),nativeGain=this.createGain.bind(this)
   this.createGain=()=>{const gain=nativeGain(),connect=gain.connect.bind(gain);gain.connect=(dest,...args)=>connect(dest===context.destination?monitor:dest,...args);return gain}
   monitor.onaudioprocess=e=>{let peak=0;for(let ch=0;ch<2;ch++){const a=e.inputBuffer.getChannelData(ch),b=e.outputBuffer.getChannelData(ch);b.set(a);for(const n of a)peak=Math.max(peak,Math.abs(n))}window.practiceAudio.peaks.push(peak)}
   monitor.connect(this.destination)
  }
 }
})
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


await open('P1-U3-L05')
await checkGates('P1-U3-L05')
const original=fixture.find(x=>x.id==='P1-U3-L05').reference
const student=original.replace('bricks, vx, vy, score, lives, state = reset()\n    while','bricks, vx, vy, score, lives, state = reset()\n    combo, score_color = 0, "white"\n    while')
 .replace('bricks, vx, vy, score, lives, state = reset()\n                elif','bricks, vx, vy, score, lives, state = reset()\n                    combo, score_color = 0, "white"\n                elif')
 .replace('score += 10\n                feedback("hit")','score += 10\n                combo += 1\n                score_color = (255, 220, 80)\n                feedback("hit")')
 .replace('lives -= 1\n                feedback("miss")','lives -= 1\n                combo = 0\n                score_color = "white"\n                feedback("miss")')
 .replace('screen.blit(font.render(hud, True, "white"), (16, 10))','screen.blit(font.render(hud, True, score_color), (16, 10))\n        screen.blit(font.render(f"Combo {combo}", True, (255, 220, 80) if combo else "white"), (16, 34))')
 .replace("events {','.join(signals) or '-'}", "events {','.join(signals) or '-'} | combo {combo}")
assert.notEqual(student,original);assert.ok(student.length<=5000)
const pixels=()=>page.locator('canvas').evaluate(c=>{
 const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data
 function stats(y0,y1,x1){let yellow=0,white=0,hash=2166136261;for(let y=y0;y<y1;y++)for(let x=0;x<x1;x++){const i=(y*c.width+x)*4;if(d[i]===255&&d[i+1]===220&&d[i+2]===80)yellow++;if(d[i]===255&&d[i+1]===255&&d[i+2]===255)white++;for(let j=0;j<4;j++)hash=Math.imul(hash^d[i+j],16777619)}return {yellow,white,hash:(hash>>>0).toString(16)}}
 const bricks=[2,3,4].filter(col=>{const i=(64*c.width+80+80*col+32)*4;return d[i]===253&&d[i+1]===166&&d[i+2]===97})
 return {hud:stats(8,32,640),combo:stats(34,54,140),bricks}
})
const scenario=async(label,scenes,score,lives,bricks,combo,bright,expectAudio=false)=>{
 await page.waitForTimeout(140)
 await page.evaluate(()=>{window.practiceAudio.pcm=[];window.practiceAudio.peaks=[]})
 await page.getByTestId('p0-unit-input-scenes').fill(scenes.join(','))
 await page.getByTestId('p0-unit-experiment').click()
 await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
 await page.waitForTimeout(100)
 const evidence={pixels:await pixels(),output:await page.getByTestId('p0-unit-stdout').textContent(),audio:await page.evaluate(()=>({pcm:window.practiceAudio.pcm.length,nonzeroPcm:window.practiceAudio.pcm.filter(x=>x>0).length,nonzeroDigital:window.practiceAudio.peaks.filter(x=>x>0).length,peak:Math.max(0,...window.practiceAudio.peaks)}))}
 console.log('SCENARIO',label,JSON.stringify(evidence))
 assert.deepEqual(evidence.pixels.bricks,bricks)
 assert.ok(evidence.output.includes('score '+score+' | lives '+lives+' | bricks '+bricks.length+' |'))
 assert.ok(evidence.output.trim().endsWith('| combo '+combo))
 assert.equal(evidence.pixels.hud.yellow>0,bright)
 assert.equal(evidence.pixels.combo.yellow>0,combo>0)
 if(expectAudio){assert.ok(evidence.audio.nonzeroPcm>0);assert.ok(evidence.audio.nonzeroDigital>0)}
 assert.equal(await page.locator('iframe').count(),0)
 return evidence
}
await change(student)
const baseline=await scenario('initial white combo zero', ['serve','idle','idle'],0,3,[2,3,4],0,false)
const one=await scenario('one hit', ['serve','hit','idle','idle','idle','idle','idle'],10,3,[3,4],1,true,true)
const two=await scenario('two consecutive hits', ['serve','hit','idle','hit','idle','idle','idle','idle'],20,3,[4],2,true,true)
assert.notEqual(one.pixels.combo.hash,two.pixels.combo.hash)
const reset=await scenario('miss clears combo', ['serve','hit','idle','hit','miss','idle','idle','idle'],20,2,[4],0,false,true)
assert.equal(reset.pixels.combo.hash,baseline.pixels.combo.hash)
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
const replay=await scenario('saved draft replay combo2', ['serve','hit','idle','hit','idle','idle','idle','idle'],20,3,[4],2,true,true)
assert.equal(replay.pixels.combo.hash,two.pixels.combo.hash)
await change(student.replace('combo = 0\n                score_color = "white"','pass  # incorrect: leave combo unchanged\n                score_color = "white"'))
const noReset=await scenario('negative miss not reset', ['serve','hit','idle','hit','miss','idle','idle','idle'],20,2,[4],2,false)
assert.equal(noReset.pixels.combo.hash,two.pixels.combo.hash)
await change(student.replace('score_color = (255, 220, 80)','score_color = "white"'))
await scenario('negative score color unchanged', ['serve','hit','idle','idle','idle','idle','idle'],10,3,[3,4],1,false)
await change(student)
const fixed=await scenario('restored miss clears combo', ['serve','hit','idle','hit','miss','idle','idle','idle'],20,2,[4],0,false,true)
assert.equal(fixed.pixels.combo.hash,baseline.pixels.combo.hash)
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.screenshot({path:'/tmp/kc-l05-practice.png'})
console.log('REVIEW_REQUIRED no automatic grade')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-l05-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
