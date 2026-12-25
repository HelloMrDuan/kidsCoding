import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const d=JSON.parse(fs.readFileSync('/tmp/kc-p2-u1-l01-prototype/fixtures.json'))
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
let page
try{
 page=await browser.newPage({viewport:{width:1440,height:900}})
 const url='http://127.0.0.1:3037/learn/python-local-preview/P2-U1-L01'
 const classroom=page.getByTestId('p0-unit-classroom'),run=page.getByTestId('p0-unit-run'),feedback=page.getByTestId('p0-unit-feedback')
 await page.goto(url,{timeout:120000});await classroom.waitFor({timeout:60000})
 const go=()=>page.getByTestId('p0-unit-continue').click()
 await go();await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='demo')
 await run.click();await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-stdout]').textContent.includes('线性：1 | 检查 1 本'),{},{timeout:60000})
 const stdout=async()=>await page.getByTestId('p0-unit-stdout').textContent()
 assert.ok((await stdout()).includes('二分：1 | 检查 7 本'));console.log('REAL_DEMO_COUNTEREXAMPLE',await stdout())
 await go();await page.waitForFunction(()=>document.querySelector('[data-testid=p0-unit-classroom]').dataset.phase==='gate')
 const edit=async(source)=>{const e=page.locator('.cm-content');await e.click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText(source);await page.waitForTimeout(300)}
 async function terminal(){await page.waitForFunction(()=>{const e=document.querySelector('[data-testid=p0-unit-feedback]');return e?.textContent.includes('本关通过')||e?.textContent.includes('有结果和目标不同')||e?.textContent.includes('报错')},{},{timeout:60000})}
 for(let i=0;i<2;i++){
   await run.click();await terminal();assert.ok((await feedback.textContent()).includes('有结果和目标不同'));assert.equal(await page.getByTestId('p0-unit-next').isEnabled(),false)
   const cases=page.getByRole('group',{name:'查看用例结果'}).getByRole('button')
   const bad=page.getByRole('button',{name:/用例 .*修正/});assert.ok(await bad.count()>0);console.log('REAL_STARTER_FAIL',i+1,await stdout(),await bad.count())
   await edit(d.reference);await run.click();await terminal();assert.ok((await feedback.textContent()).includes('本关通过'))
   const buttons=page.getByRole('button',{name:/用例 \d+ ✓/});assert.equal(await buttons.count(),5)
   for(let j=0;j<5;j++){await buttons.nth(j).click();assert.equal((await stdout()).trimEnd(),d.lesson.gates[i].cases[j].output)}
   console.log('REAL_GATE',i+1,'5/5');await page.getByTestId('p0-unit-next').click()
 }
 const student=d.reference.replace('book_status = run_book_experiment','print("我的书架策略实验")\nbook_status = run_book_experiment')
 await edit(student)
 const expected=JSON.parse(fs.readFileSync('/tmp/kc-p2-u1-l01-prototype/native-receipt.json')).practice
 const experiment=page.getByTestId('p0-unit-experiment')
 const practice=async(c)=>{for(const [key,value] of Object.entries(c.inputs))await page.getByTestId('p0-unit-input-'+key).fill(String(value))
   await experiment.click()
   await page.waitForFunction(s=>document.querySelector('[data-testid=p0-unit-stdout]')?.textContent.trimEnd()===s,c.actual,{timeout:60000})
   assert.ok((await page.getByTestId('p0-unit-stage').innerText()).includes('我的书架策略实验'));console.log('REAL_PRACTICE',JSON.stringify(c.inputs),await stdout())}
 for(const c of expected)await practice(c)
 await page.screenshot({path:'/tmp/kc-p2-u1-l01-prototype/p2-reverse-practice.png'})
 await page.getByRole('button',{name:'保存草稿',exact:true}).click();await page.waitForTimeout(500)
 await page.reload();await classroom.waitFor({timeout:60000});await practice(expected[expected.length-1])
 await page.screenshot({path:'/tmp/kc-p2-u1-l01-prototype/p2-draft-replay.png'})
 console.log('REAL_DRAFT_REOPEN; local preview only; no formal grade, no portfolio submission')
}catch(e){console.log('FAILED',String(e));if(page)await page.screenshot({path:'/tmp/kc-p2-u1-l01-prototype/p2-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
