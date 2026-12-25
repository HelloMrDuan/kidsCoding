import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const fixtures=JSON.parse(fs.readFileSync('/tmp/kc-runtime-recovery/learner-inputs/cases-current.json'))
try{
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)})
await page.goto('http://127.0.0.1:3037/learn/pygame-local-preview/P1-U4-L06',{timeout:120000})
await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
await page.getByTestId('p0-unit-continue').click()
await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='demo')
await page.getByTestId('p0-unit-continue').click()
await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='gate')
for(let gate=0;gate<2;gate++){
 const c=fixtures.find(x=>x.id==='P1-U4-L06'&&x.gate===gate)
 await page.locator('.cm-content').click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText(c.reference);await page.waitForTimeout(400)
 await page.getByTestId('p0-unit-run').click();await page.getByTestId('p0-unit-feedback').filter({hasText:'本关通过'}).waitFor({timeout:60000})
 console.log('GATE',gate,await page.getByTestId('p0-unit-stdout').textContent())
 await page.getByTestId('p0-unit-next').click()
}
await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='practice')
const canvas=page.locator('canvas')
const ship=()=>canvas.evaluate(c=>{const p=c.getContext('2d').getImageData(0,310,640,1).data;let sum=0,n=0;for(let x=0;x<640;x++){if(p[x*4]===92&&p[x*4+1]===211&&p[x*4+2]===255){sum+=x;n++}}return n?Math.round(sum/n):null})
await page.getByTestId('p0-unit-run').click()
await page.getByText('点击舞台后使用键盘',{exact:true}).waitFor({timeout:60000})
const start=Date.now();await page.waitForFunction(()=>{const c=document.querySelector('canvas');return c.getContext('2d').getImageData(320,310,1,1).data[0]===92},{},{timeout:6000})
await canvas.click();const initial=await ship();await page.keyboard.press('Enter')
await page.keyboard.down('ArrowRight');await page.waitForTimeout(500);await page.keyboard.up('ArrowRight');const right=await ship();assert(right>initial)
await page.keyboard.press('p');await page.waitForTimeout(150);const paused=await ship()
await page.keyboard.down('ArrowLeft');await page.waitForTimeout(500);await page.keyboard.up('ArrowLeft');const frozen=await ship();assert.equal(frozen,paused)
await page.keyboard.press('p');await page.keyboard.down('ArrowLeft');await page.waitForTimeout(450);await page.keyboard.up('ArrowLeft');const resumed=await ship();assert(resumed<frozen)
await page.keyboard.press('r');await page.waitForTimeout(250);const retried=await ship();assert.equal(retried,320)
console.log('ACTUAL_KEYS',{initial,right,paused,frozen,resumed,retried});await page.screenshot({path:'/tmp/kc-private-u4-minute.png'})
await page.keyboard.press('Enter')
for(let k=0;k<24;k++){
 await page.waitForTimeout(5000)
 const state=await page.evaluate(()=>({phase:document.querySelector('[data-testid=p0-unit-classroom]')?.dataset.phase,feedback:document.querySelector('[data-testid=p0-unit-feedback]')?.textContent,output:document.querySelector('[data-testid=p0-unit-stdout]')?.textContent,iframe:document.querySelectorAll('iframe').length}))
 console.log('MINUTE_TICK',Date.now()-start,state)
 if(state.output?.includes('60-second session complete'))break
 if(!state.iframe)throw new Error('runtime retired without natural output')
 if(k===23)throw new Error('natural end absent')
}
const elapsed=Date.now()-start;assert(elapsed>=57000&&elapsed<85000);assert.equal(await page.locator('iframe').count(),0)
console.log('NATURAL_COMPLETE',{elapsed,output:await page.getByTestId('p0-unit-stdout').textContent(),iframe:0})
await page.getByTestId('p0-unit-run').click();await page.getByText('点击舞台后使用键盘',{exact:true}).waitFor({timeout:60000})
await page.waitForFunction(()=>{const c=document.querySelector('canvas');return c.getContext('2d').getImageData(320,310,1,1).data[0]===92},{},{timeout:6000})
assert.equal(await ship(),320);await page.getByTestId('p0-unit-stop').click();await page.waitForFunction(()=>document.querySelectorAll('iframe').length===0,{},{timeout:6000})
console.log('FRESH_RUN_STOP',await ship(), 'iframe0');assert.deepEqual(errors,[])
}finally{await browser.close()}
