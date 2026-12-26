import assert from 'node:assert/strict';import fs from 'node:fs';import http from 'node:http';
import {chromium} from '../kidsCoding-restored/apps/web/node_modules/playwright/index.mjs';
const names=['星空','树叶','地图','山峰','风车','纸船','彩虹','图书','水滴','种子'];
const root=new URL('./reopened/',import.meta.url);const routes=new Map();for(let i=0;i<names.length;i++)for(const kind of ['lesson','project'])for(const v of ['good','bad']){
 const prefix='/'+kind+'-'+i+'/'+v+'/';const dir=new URL(kind+'-'+i+'/',root);const html=fs.readFileSync(new URL('index.html',dir),'utf8');let module=fs.readFileSync(new URL('game.mjs',dir),'utf8');if(v==='bad')module=module.replace('Math.min(10,x+dx)','Math.min(11,x+dx)');routes.set(prefix,{type:'text/html; charset=utf-8',text:html});routes.set(prefix+'game.mjs',{type:'text/javascript; charset=utf-8',text:module});
}
routes.set('/favicon.ico',{type:'text/plain',text:''});
const local=[],external=[],rejected=[];const server=http.createServer((req,res)=>{const r=routes.get(req.url);if(req.method!=='GET'||!r){rejected.push(req.url);res.writeHead(404).end();return}local.push(req.url);res.writeHead(200,{'content-type':r.type,'cache-control':'no-store'}).end(r.text)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const gameRows=[],benchRows=[],errors=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812}});await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin||!routes.has(u.pathname)){external.push(u.href);await route.abort()}else await route.continue()});const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  for(let i=0;i<names.length;i++){
   for(const kind of ['lesson','project'])for(const variant of ['good','bad']){
    await page.goto(origin+'/'+kind+'-'+i+'/'+variant+'/');for(let x=0;x<4;x++)await page.locator('#move').click();await page.locator('#point').click();await page.locator('#point').click();
    const observed={title:await page.locator('#title').textContent(),position:await page.locator('#position').textContent(),score:await page.locator('#score').textContent(),pageOk:await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)};
    if(kind==='project'){await page.locator('#reset').click();observed.reset=[await page.locator('#position').textContent(),await page.locator('#score').textContent()]}
    const pass=observed.title===names[i]+'-甲乙'&&observed.position==='10'&&observed.score==='2'&&observed.pageOk&&(kind==='lesson'||observed.reset.join(',')==='0,0');assert.equal(pass,variant==='good',JSON.stringify({kind,variant,observed}));gameRows.push({theme:names[i],kind,variant,width,observed,pass});
   }
   await page.goto('about:blank');await page.setContent('<canvas id="stage" width="260" height="120"></canvas>');
   const perf=await page.evaluate(seed=>{
    const ctx=document.getElementById('stage').getContext('2d'),frames=120,sprites=36;
    function run(reuse,wrong=false){const pool=reuse?Array.from({length:sprites},()=>({x:0,y:0})):null;let allocations=reuse?sprites:0,checksum=0;const start=performance.now();for(let f=0;f<frames;f++){ctx.clearRect(0,0,260,120);ctx.fillStyle='#176b87';for(let i=0;i<sprites;i++){const p=reuse?pool[i]:{x:0,y:0};if(!reuse)allocations++;p.x=(i*5+f+seed+(wrong?1:0))%258;p.y=(i*3+f)%118;ctx.fillRect(p.x,p.y,2,2);checksum+=p.x+p.y;}}const pix=Array.from(ctx.getImageData(0,0,260,120).data);return {elapsed:performance.now()-start,allocations,checksum,pix}}
    const baselines=[],optimized=[];let same=true;for(let i=0;i<3;i++){const a=run(false),b=run(true);baselines.push({elapsed:a.elapsed,allocations:a.allocations});optimized.push({elapsed:b.elapsed,allocations:b.allocations});same=same&&a.checksum===b.checksum&&a.pix.every((v,j)=>v===b.pix[j]);}
    const good=run(true),bad=run(true,true);return {baselines,optimized,same,negativeDetected:good.checksum!==bad.checksum||good.pix.some((v,j)=>v!==bad.pix[j])};
   },i);
   assert.equal(perf.same,true);assert.equal(perf.negativeDetected,true);assert.ok(perf.baselines.every(x=>x.allocations===4320)&&perf.optimized.every(x=>x.allocations===36));benchRows.push({theme:names[i],width,...perf});
  }
  await context.close();
 }
 assert.equal(external.length,0);assert.equal(rejected.length,0);assert.equal(errors.length,0);const summary={scope:'trusted local reopened export and fixed synthetic performance workload. Not browser Git, student content, real collaboration, or actual release.',browser:browser.version(),localRequests:local.length,externalRequests:external,rejectedRequests:rejected,runtimeErrors:errors,gameRows,benchRows,counts:{archivePositive:gameRows.filter(x=>x.variant==='good').length,archiveNegative:gameRows.filter(x=>x.variant==='bad').length,performanceComparisons:benchRows.length,performanceNegative:benchRows.filter(x=>x.negativeDetected).length}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external',external.length)
}finally{await browser.close();await new Promise(r=>server.close(r))}
