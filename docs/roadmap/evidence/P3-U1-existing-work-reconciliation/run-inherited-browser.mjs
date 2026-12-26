import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const repo=process.env.CODE_REPO,require=createRequire(repo+'/apps/web/package.json'),{chromium}=require('playwright')
const dir=process.env.EVIDENCE_DIR,fixtures=JSON.parse(fs.readFileSync(dir+'/fixtures.json'))
const l05Reference=`import csv,io
def clean_table(csv_text,fill_value):
 fill=fill_value.strip()
 if not fill:raise ValueError("missing fill")
 reader=csv.DictReader(io.StringIO(csv_text))
 if not reader.fieldnames:raise ValueError("missing header")
 target=io.StringIO()
 writer=csv.DictWriter(target,fieldnames=reader.fieldnames,lineterminator="\\n")
 writer.writeheader()
 for row in reader:
  writer.writerow({key:(value or "").strip() or fill for key,value in row.items()})
 return target.getvalue()`
const lessons=[
{id:'P3-U1-L04',lesson:fixtures.l04,solution:fixtures.l04OriginalE2ESolution,custom:['["新 文件.txt","旧:报告.md"]','_'],expected:'["新_文件.txt", "旧报告.md"]',bad:['不是 JSON','_']},
{id:'P3-U1-L05',lesson:fixtures.l05,solution:l05Reference,custom:['subject,minutes\nMath,  \nRead, 80 \nCode,"10,20"\n','0'],expected:'subject,minutes\nMath,0\nRead,80\nCode,"10,20"\n',bad:['','0']}
]
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
let page
try{
 for(const l of lessons){
  page=await browser.newPage({viewport:{width:1440,height:900}})
  const url='http://127.0.0.1:3038/learn/python-lab/'+l.id, count=page.getByTestId('python-multi-count'),source=page.getByTestId('python-multi-source'),run=page.getByTestId('python-multi-run')
  await page.goto(url,{timeout:120000})
  const enabled=()=>page.waitForFunction(()=>{const b=document.querySelector('[data-testid=python-multi-run]');return b&&!b.disabled},null,{timeout:60000})
  const waitCount=async n=>page.waitForFunction(t=>document.querySelector('[data-testid=python-multi-count]')?.textContent===t,n,{timeout:60000})
  await enabled();await run.click();await waitCount('0/'+l.lesson.cases.length);console.log('REAL_ORIGINAL_STARTER_FAIL',l.id,await count.textContent())
  const fn=l.lesson.cases[0].function
  await source.fill('def '+fn+'(*args):\n    return "ERROR:ValueError"')
  await run.click();await enabled();await waitCount('0/'+l.lesson.cases.length);console.log('REAL_STRING_FAKE_ERROR_NOT_GRADED',l.id,await count.textContent())
  await source.fill(l.solution);await run.click();await waitCount(l.lesson.cases.length+'/'+l.lesson.cases.length)
  for(let i=0;i<l.lesson.cases.length;i++){const actual=(await page.getByTestId('python-case-'+i).textContent()).replace(/^实际：/,'');assert.equal(actual,l.lesson.cases[i].expected)}
  console.log('REAL_FIXTURES_PASS',l.id,await count.textContent())
  const custom=async(args,expected)=>{for(let i=0;i<args.length;i++)await page.getByTestId('python-custom-arg-'+i).fill(args[i]);await page.getByTestId('python-custom-run').click();await page.waitForFunction(t=>document.querySelector('[data-testid=python-custom-result]')?.textContent.includes(t),expected,{timeout:60000});console.log('REAL_CUSTOM',l.id,await page.getByTestId('python-custom-result').textContent())}
  await custom(l.custom,l.expected.trimEnd());assert.ok(await page.getByTestId('python-custom-done').isVisible())
  await custom(l.bad,'ERROR:ValueError')
  await page.waitForFunction(()=>document.querySelector('[data-testid=python-local-save]')?.textContent.includes('已在本机保存'),null,{timeout:15000})
  await page.reload();await enabled();assert.equal(await source.inputValue(),l.solution)
  assert.ok(await page.getByTestId('python-custom-done').isVisible())
  console.log('REAL_DRAFT_REOPEN',l.id)
  for(const [width,height] of [[1440,900],[768,1024],[375,812]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(400)
    const sizes=await page.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth]);assert.equal(sizes[0],sizes[1])
    assert.ok(await source.isVisible()&&await page.getByTestId('python-custom-run').isVisible())
    await page.screenshot({path:dir+'/'+l.id+'-'+width+'.png'});console.log('VIEWPORT',l.id,width,sizes)
  }
  await page.close();page=null
 }
 console.log('INHERITED_ADD_ONLY_SCRATCH_PREVIEW_PASS; no merge, no production release')
}catch(e){console.log('FAILED',String(e));if(page){console.log('FEEDBACK',await page.getByTestId('python-multi-feedback').textContent().catch(()=>''));await page.screenshot({path:dir+'/integration-error.png'}).catch(()=>{})}throw e}finally{await browser.close()}
