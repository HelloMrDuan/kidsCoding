import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json')('playwright');
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});
const base='http://127.0.0.1:3041';const route=base+'/learn/classify-lab/A0-U1-L01';const expected={'nav-software':'ai',calculator:'traditional','paper-ruler':'non_digital','photo-flower':'ai','alarm-clock':'traditional',notebook:'non_digital'};const results=[],external=[];
async function context(width){const c=await browser.newContext({viewport:{width,height:812}});await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==base){external.push(u.href);await r.abort()}else await r.continue()});return c}
async function open(c){const p=await c.newPage();const r=await p.goto(route);assert.equal(r.status(),200);await p.getByTestId('classify-lab').waitFor({timeout:30000});return p}
async function pick(p,id,category,reason){const b=p.getByTestId('classify-tool-'+id+'-bucket-'+category);await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');if(reason)await p.getByTestId('classify-tool-'+id+'-reason').fill(reason)}
try{for(const width of [375,768,1280]){
 for(const name of ['all-six','missing-reasons','counterexample','creative','draft-reopen']){
  const c=await context(width),p=await open(c);
  if(name==='all-six'||name==='missing-reasons'){
   for(const [id,category] of Object.entries(expected))await pick(p,id,category,name==='missing-reasons'&&['alarm-clock','notebook'].includes(id)?null:'虚构练习依据 '+id);
   await p.getByTestId('classify-submit').click();const result=await p.getByTestId('classify-result').textContent();
   assert.match(result,name==='all-six'?/通过：6\/6 项分类有依据/:/未通过：4\/6 项分类有依据/);results.push({width,name,result});
  }else if(name==='counterexample'){await p.getByTestId('classify-counterexample-bucket-ai').click();await p.getByTestId('classify-counterexample-reason').fill('虚构原因：它会出声');await p.getByTestId('classify-submit').click();const result=await p.getByTestId('classify-counterexample-feedback').textContent();assert.match(result,/会发声不等于 AI/);results.push({width,name,result});}
  else if(name==='creative'){await p.getByTestId('classify-creative-name').fill('虚构名称');await p.getByTestId('classify-creative-bucket-ai').click();await p.getByTestId('classify-submit').click();const result=await p.getByTestId('classify-creative-feedback').textContent();assert.match(result,/需要写出理由/);results.push({width,name,result});}
  else{await pick(p,'nav-software','ai','纯虚构保存内容');await p.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('kids-lesson-owner-v1:')&&k.endsWith(':kidscoding:classify-draft:A0-U1-L01')&&localStorage.getItem(k).includes('纯虚构保存内容')));await p.close();const reopen=await open(c);assert.equal(await reopen.getByTestId('classify-tool-nav-software-bucket-ai').getAttribute('aria-pressed'),'true');assert.equal(await reopen.getByTestId('classify-tool-nav-software-reason').inputValue(),'纯虚构保存内容');const b=await context(width),other=await open(b);assert.equal(await other.getByTestId('classify-tool-nav-software-reason').inputValue(),'');await b.close();results.push({width,name,reopened:true,independentContextBlank:true});}
  await c.close();
 }
}
const c=await context(375),p=await c.newPage();const r=await p.goto(base+'/learn/classify-lab/A0-U1-L02');assert.equal(r.status(),404);await c.close();
assert.equal(external.length,0);const d={scope:'existing A0-U1-L01 trial local regression only; no actual accounts, formal opening or app changes',browser:browser.version(),results,externalRequests:external,unregisteredL02Status:r.status()};
fs.writeFileSync('/tmp/kc-a0-original-e2e.json',JSON.stringify(d,null,2)+'\n');console.log('PASS original L01',results.length,'L02 closed',r.status(),'external',external.length)
}finally{await browser.close()}
