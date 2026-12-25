import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(process.env.CODE_REPO+'/apps/web/package.json')
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'})
const fixture=JSON.parse(fs.readFileSync('/tmp/kc-runtime-recovery/learner-inputs/cases-current.json'))
let page;try{
page=await browser.newPage({viewport:{width:1440,height:900}})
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


await open('P1-U3-L06')
await checkGates('P1-U3-L06')
const original=fixture.find(x=>x.id==='P1-U3-L06').reference
const student=original.replace('LAYOUT = [".#####.", "..###.."]','LAYOUT = [["#.#...."], ["...##..", ".#....."]]')
 .replace('frame = 0','frame = 0\n    level = 0')
 .replace('enumerate(LAYOUT)','enumerate(LAYOUT[level])')
 .replace('if scene in ("serve", "retry"):\n            key = pygame.K_SPACE if scene == "serve" else pygame.K_r','key = {"serve": pygame.K_SPACE, "retry": pygame.K_r, "next": pygame.K_n}.get(scene)\n        if key is not None:')
 .replace('if event.key == pygame.K_r:\n                    bricks','if event.key == pygame.K_r or (event.key == pygame.K_n and state == "win"):\n                    if event.key == pygame.K_n:\n                        level = 1-level\n                    bricks')
 .replace('Brick Breaker | Score','My game | Score')
 .replace('\n\nLAYOUT','\nLAYOUT').replace('\n\nasync def play','\nasync def play').replace('\n\npygame.init()','\npygame.init()')
console.log('student source length',student.length);assert.ok(student.length<=5000)
const pixels=()=>page.locator('canvas').evaluate(c=>{
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 const sample=(x,y)=>Array.from(d.slice((y*c.width+x)*4,(y*c.width+x)*4+4))
 const bricks=[]
 for(let row=0;row<2;row++)for(let col=0;col<7;col++)if(sample(112+80*col,64+25*row).join(',')==='253,166,97,255')bricks.push(row+':'+col)
 return {bricks,retry:sample(260,244).join(',')==='81,208,186,255'}
})
const A=['0:0','0:2'], B=['0:3','0:4','1:1']
const win1=['serve','hit','hit'], win2=[...win1,'next','serve','hit','hit','hit'], lose2=[...win1,'next','serve','miss','serve','miss','serve','miss']
const scenario=async(label,scenes,bricks,state,score,lives)=>{
 await page.getByTestId('p0-unit-input-scenes').fill(scenes.join(','))
 await page.getByTestId('p0-unit-experiment').click()
 await page.waitForFunction(()=>!!document.querySelector('[data-testid=p0-unit-experiment]')&&!document.querySelector('[data-testid=p0-unit-experiment]').disabled,{},{timeout:60000})
 const evidence={pixels:await pixels(),output:await page.getByTestId('p0-unit-stdout').textContent()}
 console.log('SCENARIO',label,JSON.stringify(evidence))
 assert.deepEqual(evidence.pixels.bricks,bricks)
 assert.equal(evidence.pixels.retry,state==='win'||state==='lose')
 assert.ok(evidence.output.startsWith(state+' | score '+score+' | lives '+lives+' | bricks '+bricks.length+' |'))
 assert.equal(await page.locator('iframe').count(),0)
 return evidence
}
await change(student)
await scenario('first custom map', ['idle'],A,'ready',0,3)
await scenario('next before win ignored', ['next'],A,'ready',0,3)
await scenario('first win', win1,[],'win',20,3)
await scenario('next after win', [...win1,'next'],B,'ready',0,3)
await scenario('second map win', win2,[],'win',30,3)
await scenario('second win next returns first', [...win2,'next'],A,'ready',0,3)
await scenario('second map lose', lose2,B,'lose',0,0)
await scenario('second lose retry preserves map', [...lose2,'retry'],B,'ready',0,3)
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.getByRole('button',{name:'保存草稿',exact:true}).click()
await page.reload();await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
assert.equal(await page.getByTestId('p0-unit-classroom').getAttribute('data-phase'),'practice')
await scenario('draft map replay', [...win1,'next'],B,'ready',0,3)
await change(student.replace('event.key == pygame.K_n and state == "win"','event.key == pygame.K_n'))
await scenario('negative early switch', ['next'],B,'ready',0,3)
await change(student.replace('level = 1-level\n                    bricks, vx, vy, score, lives, state = reset()','level = 1-level\n                    state = "ready"'))
await scenario('negative no board rebuild', [...win1,'next'],[],'ready',20,3)
await change(student)
await scenario('restored after win', [...win1,'next'],B,'ready',0,3)
assert.ok(await page.getByTestId('p0-unit-finish').isDisabled())
await page.screenshot({path:'/tmp/kc-l06-practice.png'})
console.log('REVIEW_REQUIRED no automatic grade')
assert.deepEqual(errors,[])
}catch(e){console.log('FAILED',e);await page?.screenshot({path:'/tmp/kc-l06-error.png'}).catch(()=>{});throw e}finally{await browser.close()}
