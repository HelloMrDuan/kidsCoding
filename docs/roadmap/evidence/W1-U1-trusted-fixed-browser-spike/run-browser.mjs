import assert from 'node:assert/strict';import fs from 'node:fs';import http from 'node:http';import {createHash} from 'node:crypto';
import {chromium} from '../kidsCoding-restored/apps/web/node_modules/playwright/index.mjs';import {cases} from './fixtures.mjs';
const originPaths=new Map();for(let i=0;i<cases.length;i++)for(const v of ['good','bad'])originPaths.set('/case-'+i+'-'+v,{type:'text/html; charset=utf-8',text:cases[i][v]});
for(const f of ['logic.mjs','missing.mjs'])originPaths.set('/'+f,{type:'text/javascript; charset=utf-8',text:fs.readFileSync(new URL('./'+f,import.meta.url),'utf8')});
originPaths.set('/favicon.ico',{type:'text/plain',text:''});const local=[],rejected=[];
const server=http.createServer((req,res)=>{const r=originPaths.get(req.url);if(req.method!=='GET'||!r){rejected.push(req.method+' '+req.url);res.writeHead(404).end();return}local.push(req.url);res.writeHead(200,{'content-type':r.type,'cache-control':'no-store'}).end(r.text)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const rows=[],external=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812}});await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin||!originPaths.has(u.pathname)){external.push(u.href);await route.abort()}else await route.continue()});const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(String(e)));
  for(let i=0;i<cases.length;i++)for(const variant of ['good','bad']){
   const c=cases[i];errors=[];await page.goto(origin+'/case-'+i+'-'+variant);const observed={};let pass=false;
   const text=id=>page.locator(id).textContent(),click=id=>page.locator(id).click();
   if(c.id==='W1-U1-L01'){observed.before=await text('#card');await click('#hit');observed.after=await text('#card');pass=observed.before===c.hero.name+' | HP '+c.hero.hp+' | speed '+c.hero.speed&&observed.after===c.hero.name+' | HP '+(c.hero.hp-3)+' | speed '+c.hero.speed}
   else if(c.id==='W1-U1-L02'){observed.before=await page.locator('#bag li').allTextContents();await click('#push');observed.push=await page.locator('#bag li').allTextContents();await click('#remove');observed.remove=await page.locator('#bag li').allTextContents();pass=observed.before.join('|')==='地图|药水|钥匙'&&observed.push.join('|')==='地图|药水|钥匙|药水'&&observed.remove.join('|')==='地图|钥匙'}
   else if(c.id==='W1-U1-L03'){observed.damage=await text('#damage');await click('#a');await click('#a');await click('#b');observed.counts=await text('#counts');pass=observed.damage==='2,0,0'&&observed.counts==='2,1'}
   else if(c.id==='W1-U1-L04'){observed.output=await text('#result');observed.moduleErrors=errors.slice();pass=observed.output===c.hero.name+' | HP '+c.hero.hp+' | speed '+c.hero.speed&&errors.length===0;if(variant==='bad')assert.ok(errors.some(x=>/export.*heroCard|heroCard.*export/i.test(x)),JSON.stringify(errors))}
   else if(c.id==='W1-U1-L05'){await click('#parse');observed.json=await text('#json');await page.locator('#data').fill('{');await click('#parse');observed.badJson=await text('#json');await click('#load');observed.loading=await text('#state');await click('#ok');observed.success=await text('#state');await click('#load');await click('#fail');observed.failure=await text('#state');pass=observed.json==='7'&&observed.badJson==='JSON错误'&&observed.loading==='加载中'&&observed.success==='成功：虚构资料'&&observed.failure==='失败'}
   else {const input=page.locator('#answer');await click('#grade');observed.invalid=await text('#message');await input.fill('不正确');await click('#grade');observed.wrong=await text('#score');await input.fill(c.bank[1].answer);await click('#grade');observed.correct=await text('#score');await click('#export');const exported=await page.locator('#bank').inputValue();observed.exportCount=JSON.parse(exported).length;await page.reload();await page.locator('#answer').fill(c.bank[0].answer);await click('#grade');await page.locator('#bank').fill(exported);await click('#import');observed.reopened=await text('#question');observed.reset=await text('#score');await page.locator('#bank').fill('[]');await click('#import');observed.invalidBank=await text('#message');pass=observed.invalid==='请输入答案'&&observed.wrong==='0/'+c.bank.length&&observed.correct==='1/'+c.bank.length&&observed.exportCount===c.bank.length&&observed.reopened===c.bank[0].question&&observed.reset==='0/'+c.bank.length&&observed.invalidBank==='题库格式错误'}
   observed.pageOk=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);pass=pass&&observed.pageOk;
   if(c.id!=='W1-U1-L04'||variant==='good')assert.equal(errors.length,0,JSON.stringify(errors));
   assert.equal(pass,variant==='good',JSON.stringify({id:c.id,topic:c.topic,variant,width,observed}));
   rows.push({id:c.id,topic:c.topic,width,variant,sha256:createHash('sha256').update(c[variant]).digest('hex'),observed,pass});
  }
  await context.close();
 }
 assert.equal(external.length,0);assert.equal(rejected.length,0);
 const summary={scope:'trusted fixed JS + real local ES modules. Local loopback fixture server only; not real learner sandbox',browser:browser.version(),localRequests:local.length,externalRequests:external,rejectedRequests:rejected,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'local fixture requests',local.length,'external',external.length);
}finally{await browser.close();await new Promise(r=>server.close(r))}
