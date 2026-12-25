import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const dir='/tmp/kc-p2-u1-l02-prototype',d=JSON.parse(fs.readFileSync(dir+'/fixtures.json')),native=JSON.parse(fs.readFileSync(dir+'/native-receipt.json'))
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
let page
try{
 page=await browser.newPage({viewport:{width:1440,height:900}})
 const url='http://127.0.0.1:3037/learn/python-local-preview/P2-U1-L02'
 const classroom=page.getByTestId('p0-unit-classroom'),run=page.getByTestId('p0-unit-run'),feedback=page.getByTestId('p0-unit-feedback')
 await page.goto(url,{timeout:120000});await classroom.waitFor({timeout:60000})
 const go=()=>page.getByTestId('p0-unit-continue').click()
 const phase=async name=>page.waitForFunction(x=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase===x,name)
 const stdout=async()=>await page.getByTestId('p0-unit-stdout').textContent()
 const waitOutput=async output=>page.waitForFunction(s=>document.querySelector('[data-testid=p0-unit-stdout]')?.textContent.trimEnd()===s,output,{timeout:60000})
 await go();await phase('demo');await run.click();await waitOutput(d.lesson.gates[0].cases[0].output)
 console.log('REAL_DEMO',await stdout())
 await go();await phase('gate')
 const edit=async(source)=>{const e=page.locator('.cm-content');await e.click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText(source);await page.waitForTimeout(300)}
 async function terminal(){await page.waitForFunction(()=>{const e=document.querySelector('[data-testid=p0-unit-feedback]');return e?.textContent.includes('本关通过')||e?.textContent.includes('有结果和目标不同')||e?.textContent.includes('报错')},{},{timeout:60000})}
 for(let i=0;i<2;i++){
   await run.click();await terminal();assert.ok((await feedback.textContent()).includes('有结果和目标不同'));assert.equal(await page.getByTestId('p0-unit-next').isEnabled(),false)
   const bad=page.getByRole('button',{name:/用例 .*修正/});assert.equal(await bad.count(),native.cases.filter(r=>r.gate===i+1&&r.negativeDetected).length);console.log('REAL_STARTER_FAIL',i+1,await stdout(),await bad.count())
   await edit(d.reference);await run.click();await terminal();assert.ok((await feedback.textContent()).includes('本关通过'))
   const buttons=page.getByRole('button',{name:/用例 \d+ ✓/});assert.equal(await buttons.count(),d.lesson.gates[i].cases.length)
   for(let j=0;j<d.lesson.gates[i].cases.length;j++){await buttons.nth(j).click();assert.equal((await stdout()).trimEnd(),d.lesson.gates[i].cases[j].output)}
   console.log('REAL_GATE',i+1,d.lesson.gates[i].cases.length+' passed');await page.getByTestId('p0-unit-next').click()
 }
 const experiment=page.getByTestId('p0-unit-experiment')
 const practice=async(c,output=c.actual)=>{for(const [key,value] of Object.entries(c.inputs))await page.getByTestId('p0-unit-input-'+key).fill(Array.isArray(value)?value.join(','):String(value))
   await experiment.click();await waitOutput(output);console.log('REAL_PRACTICE',JSON.stringify(c.inputs),await stdout())}
 await practice(native.practice[2],native.practiceUnrepaired)
 const student=d.lesson.practice.starter.replace('elif mode == "todo-words":','elif mode == "words":').replace('\ninvestigate(labels, clue, mode)','\nprint("我的线索搜寻任务")\ninvestigate(labels, clue, mode)')
 await edit(student)
 for(const c of native.practice){await practice(c);assert.ok((await page.getByTestId('p0-unit-stage').innerText()).includes('我的线索搜寻任务'))}
 const target=native.practice[2];await practice(target)
 await page.screenshot({path:dir+'/desktop-practice.png'})
 await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.waitForTimeout(500)
 await page.reload();await classroom.waitFor({timeout:60000});await practice(target)
 console.log('REAL_DRAFT_REOPEN',await stdout())
 for(const [width,height] of [[768,1024],[375,812]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(500)
   const tab=page.getByTestId('p0-unit-tab-result'); if(await tab.isVisible())await tab.click()
   assert.ok(await page.getByTestId('p0-unit-stage').isVisible())
   const overflow=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}))
   console.log('VIEWPORT',width,height,JSON.stringify(overflow))
   await page.screenshot({path:dir+'/viewport-'+width+'.png'})
 }
 console.log('REAL_DRAFT_REOPEN; local early preview only; no formal grade, no portfolio submission')
}catch(e){console.log('FAILED',String(e));if(page)await page.screenshot({path:dir+'/error.png'}).catch(()=>{});throw e}finally{await browser.close()}
