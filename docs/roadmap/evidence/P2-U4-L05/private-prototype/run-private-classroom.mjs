import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json'),{chromium}=require('playwright')
const dir='/tmp/kc-p2-u4-l05-prototype',d=JSON.parse(fs.readFileSync(dir+'/fixtures.json')),native=JSON.parse(fs.readFileSync(dir+'/native-receipt.json'))
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
let page, timingRows=0
const re=/^实测字节：列表 \[([0-9, ]+)\] 中位数 (\d+)；流式 \[([0-9, ]+)\] 中位数 (\d+)$/
function inspectTimings(output,count){
 const rows=output.split('\n').filter(l=>l.startsWith('实测字节：'))
 assert.equal(rows.length,count)
 const points=[]
 for(const row of rows){
  const m=row.match(re);assert.ok(m,row)
  for(const [samples,median] of [[m[1],m[2]],[m[3],m[4]]]){
   const t=samples.split(',').map(Number);assert.equal(t.length,3);assert.ok(t.every(x=>Number.isInteger(x)&&x>=0))
   assert.equal(t.slice().sort((a,b)=>a-b)[1],Number(median))
  }
  points.push([Number(m[2]),Number(m[4])])
 }
 if(points.length){
  assert.equal(points.length,3);const scale=Math.max(...points.flat())||1,expected=['LINE 20 285 460 285']
  for(const j of [0,1]){
   const coords=points.map((p,i)=>[70+i*170,285-(18+Math.floor(210*p[j]/scale))])
   for(let i=0;i<2;i++)expected.push('LINE '+[...coords[i],...coords[i+1]].join(' '))
   for(const point of coords)expected.push('DOT '+[...point,j===0?5:9].join(' '))
  }
  assert.deepEqual(output.split('\n').filter(l=>l.startsWith('LINE ')||l.startsWith('DOT ')),expected)
 }
 timingRows+=rows.length
 return rows
}
try{
 page=await browser.newPage({viewport:{width:1440,height:900}})
 const url='http://127.0.0.1:3037/learn/python-local-preview/P2-U4-L05'
 const classroom=page.getByTestId('p0-unit-classroom'),run=page.getByTestId('p0-unit-run'),feedback=page.getByTestId('p0-unit-feedback')
 await page.goto(url,{timeout:120000});await classroom.waitFor({timeout:60000})
 const go=()=>page.getByTestId('p0-unit-continue').click()
 const phase=async name=>page.waitForFunction(x=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase===x,name)
 const stdout=async()=>await page.getByTestId('p0-unit-stdout').textContent()
 const waitCore=async(core,count)=>page.waitForFunction(({core,count})=>{
   const text=document.querySelector('[data-testid=p0-unit-stdout]')?.textContent.trimEnd()
   if(!text)return false
   const rows=text.split('\n');return rows.filter(l=>!l.startsWith('实测字节：')&&!l.startsWith('折线为')&&!l.startsWith('LINE ')&&!l.startsWith('DOT ')).join('\n')===core&&rows.filter(l=>l.startsWith('实测字节：')).length===count
 },{core,count},{timeout:60000})
 const shapeCheck=async(output)=>{
  const lines=output.split('\n').filter(l=>l.startsWith('LINE ')).map(l=>l.slice(5).split(' '))
  const dots=output.split('\n').filter(l=>l.startsWith('DOT ')).map(l=>l.slice(4).split(' '))
  const canvas=page.getByTestId('python-drawing-canvas')
  if(!lines.length){assert.equal(await canvas.count(),0);return []}
  const a=await canvas.locator('line').evaluateAll(el=>el.map(e=>['x1','y1','x2','y2'].map(k=>e.getAttribute(k))))
  const b=await canvas.locator('circle').evaluateAll(el=>el.map(e=>['cx','cy','r'].map(k=>e.getAttribute(k))))
  assert.deepEqual(a,lines);assert.deepEqual(b,dots)
  return {lines:a,dots:b}
 }
 await go();await phase('demo');await run.click();await waitCore(native.demoDeterministic,3)
 let out=(await stdout()).trimEnd();console.log('REAL_DEMO_PEAKS',JSON.stringify(inspectTimings(out,3)));await shapeCheck(out)
 await go();await phase('gate')
 const edit=async(source)=>{const e=page.locator('.cm-content');await e.click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText(source);await page.waitForTimeout(300)}
 async function terminal(){await page.waitForFunction(()=>{const e=document.querySelector('[data-testid=p0-unit-feedback]');return e?.textContent.includes('本关通过')||e?.textContent.includes('有结果和目标不同')||e?.textContent.includes('报错')},{},{timeout:60000})}
 for(let i=0;i<2;i++){
  await run.click();await terminal();assert.ok((await feedback.textContent()).includes('有结果和目标不同'));assert.equal(await page.getByTestId('p0-unit-next').isEnabled(),false)
  const bad=page.getByRole('button',{name:/用例 .*修正/});assert.equal(await bad.count(),6);console.log('REAL_STARTER_FAIL',i+1,await bad.count())
  await edit(d.reference);await run.click();await terminal();assert.ok((await feedback.textContent()).includes('本关通过'))
  const buttons=page.getByRole('button',{name:/用例 \d+ ✓/});assert.equal(await buttons.count(),d.lesson.gates[i].cases.length)
  for(let j=0;j<d.lesson.gates[i].cases.length;j++){
   await buttons.nth(j).click();const expected=d.lesson.gates[i].cases[j].output
   assert.equal((await stdout()).trimEnd(),expected);await shapeCheck(expected)
  }
  console.log('REAL_GATE',i+1,6,'passed');await page.getByTestId('p0-unit-next').click()
 }
 await phase('practice')
 const experiment=page.getByTestId('p0-unit-experiment')
 const practice=async(c,core=c.deterministic,count=c.points.length)=>{
  for(const [key,value] of Object.entries(c.inputs))await page.getByTestId('p0-unit-input-'+key).fill(String(value))
  await experiment.click();await waitCore(core,count)
  await page.waitForFunction(()=>{const b=document.querySelector('[data-testid=p0-unit-experiment]');return b&&!b.disabled},null,{timeout:60000})
  const out=(await stdout()).trimEnd(),rows=inspectTimings(out,count),bars=await shapeCheck(out)
  console.log('REAL_PRACTICE',JSON.stringify(c.inputs),JSON.stringify(rows),out.split('\n').filter(l=>l.startsWith('比较次数：')).join(' | '),JSON.stringify(bars))
  return bars
 }
 await practice(native.practice[0],native.practiceUnrepaired,0)
 const student=d.lesson.practice.starter.replace('show=0  # TODO: 使用实际显示开关','show=show').replace('\nexperiment(base,show)','\nprint("我的Python内存实验")\nexperiment(base,show)')
 await edit(student)
 for(let j=0;j<native.practice.length;j++){
  await practice(native.practice[j])
  if(j<3)await page.getByTestId('p0-unit-stage').screenshot({path:dir+'/frame-'+j+'.png'})
 }
 const target=native.practice[3];await practice(target)
 await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.waitForTimeout(500)
 await page.reload();await classroom.waitFor({timeout:60000});await practice(target)
 console.log('REAL_DRAFT_REOPEN')
 await page.getByText('Python 标准输出',{exact:true}).click();await page.screenshot({path:dir+'/desktop-practice.png'})
 for(const [width,height] of [[768,1024],[375,812]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(500)
  const tab=page.getByTestId('p0-unit-tab-result');if(await tab.isVisible())await tab.click()
  assert.ok(await page.getByTestId('p0-unit-stage').isVisible())
  const overflow=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}))
  assert.equal(overflow.width,overflow.scroll);console.log('VIEWPORT',width,height,JSON.stringify(overflow));await page.screenshot({path:dir+'/viewport-'+width+'.png'})
 }
 console.log(JSON.stringify({realGateCases:12,wrongCases:12,practiceScenarios:10,realMeasurementRows:timingRows,medianChecks:timingRows*2,localOnly:true,productionApproved:false}))
}catch(e){console.log('FAILED',String(e));if(page){console.log('ACTUAL_FEEDBACK',await page.getByTestId('p0-unit-feedback').textContent().catch(()=>''));console.log('ACTUAL_STDOUT',await page.getByTestId('p0-unit-stdout').textContent().catch(()=>''));await page.screenshot({path:dir+'/error.png'}).catch(()=>{})}throw e}finally{await browser.close()}
