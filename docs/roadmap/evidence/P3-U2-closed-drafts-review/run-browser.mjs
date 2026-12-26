import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const repo=process.env.CODE_REPO,require=createRequire(repo+'/apps/web/package.json'),{chromium}=require('playwright')
const dir=process.env.EVIDENCE_DIR,d=JSON.parse(fs.readFileSync(dir+'/fixtures.json')),solution=fs.readFileSync(dir+'/independent-reference.py','utf8')
const custom={
 'P3-U2-L01':{args:['[7, 3, 9]','1'],fragment:'平均：6.3；中位数：7.0',bad:['[]','1']},
 'P3-U2-L03':{args:['项目,人数\n乒乓,12\n篮球,6\n','12'],fragment:'乒乓：############ (12)',bad:['项目,人数\n甲,abc\n乙,4\n','12']},
 'P3-U2-L04':{args:['项目,金额\n甲,4\n乙,6\n','1'],fragment:'甲：4 (40.0%)',bad:['项目,金额\n甲,0\n乙,0\n','1']},
 'P3-U2-L05':{args:['项目,数值\nA,10\nB,11\nC,12\nD,90\n','1.5'],fragment:'D：90',bad:['项目,数值\n甲,1\n乙,1\n丙,1\n','1']},
 'P3-U2-L06':{args:['项目,数值\nA,4\nB,5\nC,9\n','1','1'],fragment:'平均：6.0；中位数：5.0',bad:['项目,数值\nA,1\nB,1\nC,1\n','1','1']}
}
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
let page
try{
 for(const [id,l] of Object.entries(d)){
  page=await browser.newPage({viewport:{width:1440,height:900}})
  const url='http://127.0.0.1:3038/learn/python-lab/'+id,count=page.getByTestId('python-multi-count'),source=page.getByTestId('python-multi-source'),run=page.getByTestId('python-multi-run')
  await page.goto(url,{timeout:120000})
  const enabled=()=>page.waitForFunction(()=>{const b=document.querySelector('[data-testid=python-multi-run]');return b&&!b.disabled},null,{timeout:60000})
  const waitCount=async n=>page.waitForFunction(t=>document.querySelector('[data-testid=python-multi-count]')?.textContent===t,n,{timeout:60000})
  await enabled();await run.click();await waitCount('0/'+l.cases.length);console.log('REAL_ORIGINAL_STARTER_FAIL',id,await count.textContent())
  await source.fill('def '+l.cases[0].function+'(*args):\n    return "ERROR:ValueError"');await run.click();await enabled();await waitCount('0/'+l.cases.length);console.log('REAL_FAKE_ERROR_NOT_GRADED',id)
  await source.fill(solution);await run.click();await waitCount(l.cases.length+'/'+l.cases.length)
  for(let i=0;i<l.cases.length;i++)assert.equal((await page.getByTestId('python-case-'+i).textContent()).replace(/^实际：/,''),l.cases[i].expected)
  console.log('REAL_EXACT_OLD_FIXTURES_PASS',id,await count.textContent())
  const practice=async(args,fragment)=>{for(let i=0;i<args.length;i++)await page.getByTestId('python-custom-arg-'+i).fill(args[i]);await page.getByTestId('python-custom-run').click();await page.waitForFunction(t=>document.querySelector('[data-testid=python-custom-result]')?.textContent.includes(t),fragment,{timeout:60000});console.log('REAL_CUSTOM',id,await page.getByTestId('python-custom-result').textContent())}
  await practice(custom[id].args,custom[id].fragment);assert.ok(await page.getByTestId('python-custom-done').isVisible())
  await practice(custom[id].bad,'ERROR:ValueError')
  await page.waitForFunction(()=>document.querySelector('[data-testid=python-local-save]')?.textContent.includes('已在本机保存'),null,{timeout:15000})
  await page.reload();await enabled();assert.equal(await source.inputValue(),solution);assert.ok(await page.getByTestId('python-custom-done').isVisible());console.log('REAL_DRAFT_REOPEN',id)
  for(const [w,h] of [[1440,900],[768,1024],[375,812]]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(300);const sizes=await page.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth]);assert.equal(sizes[0],sizes[1]);console.log('VIEWPORT',id,w,sizes);if(w===1440||w===375)await page.screenshot({path:dir+'/'+id+'-'+w+'.png'})}
  await page.close();page=null
 }
 console.log('CLOSED_DRAFT_FIXTURE_REVIEW_PASS; text results only, no formal graphical acceptance or release')
}catch(e){console.log('FAILED',String(e));if(page){console.log('FEEDBACK',await page.getByTestId('python-multi-feedback').textContent().catch(()=>''));await page.screenshot({path:dir+'/integration-error.png'}).catch(()=>{})}throw e}finally{await browser.close()}
