import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const dir='/tmp/kc-p3-u3-project-prototype',d=JSON.parse(fs.readFileSync(dir+'/fixtures.json')),native=JSON.parse(fs.readFileSync(dir+'/native-receipt.json'))
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
let page
try{
 page=await browser.newPage({viewport:{width:1440,height:900}})
 const url='http://127.0.0.1:3037/learn/python-local-preview/P3-U3-PROJECT'
 const classroom=page.getByTestId('p0-unit-classroom'),run=page.getByTestId('p0-unit-run'),feedback=page.getByTestId('p0-unit-feedback')
 await page.goto(url,{timeout:120000});await classroom.waitFor({timeout:60000})
 const go=()=>page.getByTestId('p0-unit-continue').click()
 const phase=async name=>page.waitForFunction(x=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase===x,name)
 const stdout=async()=>await page.getByTestId('p0-unit-stdout').textContent()
 const waitOutput=async output=>page.waitForFunction(s=>document.querySelector('[data-testid=p0-unit-stdout]')?.textContent.trimEnd()===s,output,{timeout:60000})
 const shapeCheck=async(output)=>{
   const expected=output.split('\n').filter(l=>l.startsWith('POLYGON ')).map(l=>l.slice(8))
   const dots=output.split('\n').filter(l=>l.startsWith('DOT ')).map(l=>l.slice(4).split(' '))
   const canvas=page.getByTestId('python-drawing-canvas')
   if(!/^(LINE |DOT |POLYGON )/m.test(output)){assert.equal(await canvas.count(),0);return {bars:[],dots:[]}}
   const actual=await canvas.locator('polygon').evaluateAll(el=>el.map(e=>e.getAttribute('points')))
   const actualDots=await canvas.locator('circle').evaluateAll(el=>el.map(e=>[e.getAttribute('cx'),e.getAttribute('cy'),e.getAttribute('r')]))
   assert.deepEqual(actual,expected);assert.deepEqual(actualDots,dots);assert.deepEqual(await canvas.locator('line').evaluateAll(el=>el.map(e=>['x1','y1','x2','y2'].map(k=>e.getAttribute(k)))),output.split('\n').filter(l=>l.startsWith('LINE ')).map(l=>l.slice(5).split(' ')))
   return {bars:actual,dots:actualDots}
 }
 await go();await phase('demo');await run.click();await waitOutput(native.demoActual)
 console.log('REAL_DEMO',JSON.stringify(await shapeCheck((await stdout()).trimEnd())))
 await go();await phase('gate')
 const edit=async(source)=>{const e=page.locator('.cm-content');await e.click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText(source);await page.waitForTimeout(300)}
 async function terminal(){await page.waitForFunction(()=>{const e=document.querySelector('[data-testid=p0-unit-feedback]');return e?.textContent.includes('本关通过')||e?.textContent.includes('有结果和目标不同')||e?.textContent.includes('报错')},{},{timeout:60000})}
 for(let i=0;i<2;i++){
   await run.click();await terminal();assert.ok(/有结果和目标不同|报错/.test(await feedback.textContent()));assert.equal(await page.getByTestId('p0-unit-next').isEnabled(),false)
   const bad=page.getByRole('button',{name:/用例 .*修正/});assert.equal(await bad.count(),native.cases.filter(r=>r.gate===i+1&&r.negativeDetected).length);console.log('REAL_STARTER_FAIL',i+1,await bad.count())
   await edit(d.reference);await run.click();await terminal();assert.ok((await feedback.textContent()).includes('本关通过'))
   const buttons=page.getByRole('button',{name:/用例 \d+ ✓/});assert.equal(await buttons.count(),d.lesson.gates[i].cases.length)
   for(let j=0;j<d.lesson.gates[i].cases.length;j++){await buttons.nth(j).click();const expect=d.lesson.gates[i].cases[j].output;assert.equal((await stdout()).trimEnd(),expect);await shapeCheck(expect)}
   console.log('REAL_GATE',i+1,d.lesson.gates[i].cases.length+' passed');await page.getByTestId('p0-unit-next').click()
 }
 const experiment=page.getByTestId('p0-unit-experiment')
 const practice=async(c,output=c.actual)=>{for(const [key,value] of Object.entries(c.inputs))await page.getByTestId('p0-unit-input-'+key).fill(Array.isArray(value)?value.join(','):String(value))
   await experiment.click();await waitOutput(output);const shapes=await shapeCheck(output);console.log('REAL_PRACTICE',JSON.stringify(c.inputs),output.split('\n').filter(l=>l.startsWith('有效数：')||l.startsWith('平均分：')||l.startsWith('第')).join(' | '),JSON.stringify(shapes));return shapes}
 await practice(native.practice[0],native.practiceUnrepaired)
 const student=d.lesson.practice.starter.replace('end=x+25  # TODO: 使用虚拟结束时刻','end=30+400*b//scale').replace('\nexperiment(rules,scenario,text,timeout,cap)','\nprint("我的虚拟提醒项目")\nexperiment(rules,scenario,text,timeout,cap)')
 await edit(student)
 let last=[]
 for(let j=0;j<native.practice.length;j++){const c=native.practice[j],shapes=await practice(c);if(j<3){await page.getByTestId('p0-unit-stage').screenshot({path:dir+'/frame-'+j+'.png'})}}
 const target=native.practice[0];await practice(target)
 await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.waitForTimeout(500)
 await page.reload();await classroom.waitFor({timeout:60000});await practice(target)
 console.log('REAL_DRAFT_REOPEN')
 await page.getByText('Python 标准输出',{exact:true}).click()
 await page.screenshot({path:dir+'/desktop-practice.png'})
 for(const [width,height] of [[768,1024],[375,812]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(500)
   const tab=page.getByTestId('p0-unit-tab-result');if(await tab.isVisible())await tab.click()
   assert.ok(await page.getByTestId('p0-unit-stage').isVisible())
   const overflow=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}))
   assert.equal(overflow.width,overflow.scroll);console.log('VIEWPORT',width,height,JSON.stringify(overflow))
   await page.screenshot({path:dir+'/viewport-'+width+'.png'})
 }
 console.log('REAL_DRAFT_REOPEN; actual synthetic policy, dummy config, virtual acquisition and reminder, no networking or real sleep, local early preview, no formal grade or portfolio submission')
}catch(e){console.log('FAILED',String(e));if(page){console.log('ACTUAL_STDOUT',await page.getByTestId('p0-unit-stdout').textContent().catch(()=>''));console.log('ACTUAL_FEEDBACK',await page.getByTestId('p0-unit-feedback').textContent().catch(()=>''));}if(page)await page.screenshot({path:dir+'/error.png'}).catch(()=>{});throw e}finally{await browser.close()}
