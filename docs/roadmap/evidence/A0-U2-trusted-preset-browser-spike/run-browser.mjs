import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const repo=process.env.KC_REPO;const {chromium}=createRequire(repo+'/apps/web/package.json')('playwright');
const pyodide=path.join(repo,'apps/web/node_modules/pyodide');
const allowed=new Map([['/pyodide.mjs','text/javascript'],['/pyodide.asm.js','text/javascript'],['/pyodide.asm.wasm','application/wasm'],['/python_stdlib.zip','application/zip'],['/pyodide-lock.json','application/json']]);
const local=[],external=[],rejected=[];
const server=http.createServer((req,res)=>{if(req.method!=='GET'){rejected.push(req.method);res.writeHead(404).end();return}if(req.url==='/'){local.push('/');res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'wasm-unsafe-eval\';connect-src \'self\';style-src \'unsafe-inline\';img-src data:;form-action \'none\'"><style>body{margin:12px;font:16px Arial}p,li{overflow-wrap:anywhere}canvas{max-width:100%;height:auto}</style><h1>固定模拟AI教具</h1><canvas width="180" height="100"></canvas><div id="poster"></div><p id="result"></p>');return}if(!allowed.has(req.url)){rejected.push(req.url);res.writeHead(404).end();return}local.push(req.url);res.writeHead(200,{'content-type':allowed.get(req.url)});fs.createReadStream(pyodide+req.url).pipe(res)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});
let rows=[];
try{
 const context=await browser.newContext();await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin||(u.pathname!=='/'&&!allowed.has(u.pathname))){external.push(u.href);await route.abort()}else await route.continue()});const page=await context.newPage();await page.goto(origin);
 const actual=await page.evaluate(async()=>{const p=await import('/pyodide.mjs');const py=await p.loadPyodide({indexURL:location.origin+'/'});const results=[];for(let i=0;i<10;i++){const code='print("步骤'+i+'")\nprint('+i+' + 1)';const out=[];py.setStdout({batched:s=>out.push(s)});py.runPython(code);results.push({code,actual:out.join('\n')})}return {version:py.version,results}});
 assert.equal(actual.results.length,10);
 for(let seed=0;seed<10;seed++)assert.equal(actual.results[seed].actual,'步骤'+seed+'\n'+(seed+1));
 for(const width of [375,768,1280]){
  await page.setViewportSize({width,height:812});
  for(let seed=0;seed<10;seed++)for(const id of ['A0-U2-L01','A0-U2-L02','A0-U2-L03','A0-U2-L04','A0-U2-L05','A0-U2-L06','A0-U2-PROJECT'])for(const variant of ['good','bad']){
   const observed=await page.evaluate(({id,seed,variant,python})=>{
    const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),poster=document.getElementById('poster');poster.replaceChildren();
    // The following are explicitly authored preset mock outputs, not a generative model.
    const subject='虚构图卡'+seed,scene='蓝色背景',style='几何风格',aspect='横向画幅';
    const prompt={subject,scene,style,aspect};
    const render=(fields)=>{ctx.clearRect(0,0,180,100);ctx.fillStyle=fields.scene===scene?'#dceaf5':'#fff';ctx.fillRect(0,0,180,100);ctx.fillStyle='#287a46';if(fields.style===style)ctx.fillRect(56,30,68,40);else{ctx.beginPath();ctx.arc(90,50,20,0,Math.PI*2);ctx.fill()}return [...ctx.getImageData(10,10,1,1).data]};
    let result,pass=false;
    if(id==='A0-U2-L01'){
     const selected=variant==='bad'?{...prompt,scene:''}:prompt;const missing=Object.keys(prompt).filter(k=>!selected[k]);const pixel=render(selected);result={prompt,selected,missing,pixel,kind:'预置人工示例'};pass=missing.length===0&&pixel.join(',')==='220,234,245,255';
    }else if(id==='A0-U2-L02'){
     const expected='步骤'+seed+'\n'+(seed+1),mock=variant==='bad'?expected.split('\n').reverse().join('\n'):expected;result={python:python.code,observedPython:python.actual,mockExplanation:mock,matches:python.actual===mock};pass=result.matches&&python.actual===expected;
    }else if(id==='A0-U2-L03'){
     const vague=[{subject,scene:'',style:'',aspect},{subject,scene:'树林',style:'',aspect:''},{subject,scene:'',style:'水彩',aspect:''}];
     const specific=[{...prompt},{...prompt,style:'线条风格'},{...prompt,scene:'浅蓝背景'}];
     const options=variant==='bad'?specific.map(()=>({...specific[0]})):specific;const differences=vague.map((v,i)=>Object.keys(prompt).filter(k=>v[k]!==options[i][k]));
     result={vague,specific:options,differences,distinct:new Set(options.map(JSON.stringify)).size,kind:'固定人工预置样例，不调用模型'};
     pass=result.distinct===3&&differences.every(d=>d.length>=2);
    }else if(id==='A0-U2-L04'){
     const facts=[{key:'三角形边数',value:3,source:'定义卡A'},{key:'正方形边数',value:4,source:'定义卡B'},{key:'一周天数',value:7,source:'日历卡C'}];
     const answer=[{key:'三角形边数',value:4},{key:'正方形边数',value:3},{key:'一周天数',value:7}];
     const checked=answer.map(a=>{const f=facts.find(x=>x.key===a.key);return{...a,source:f.source,correction:f.value,wrong:variant==='bad'?false:a.value!==f.value}});
     result={answer,checked,errors:checked.filter(x=>x.wrong).length};pass=result.errors===2&&checked[0].correction===3&&checked[1].correction===4;
    }else if(id==='A0-U2-L05'){
     const assets=[{id:'own',permission:'原创'},{id:'allowed',permission:'明确书面允许本练习并要求署名'},{id:'unknown',permission:'未知'},{id:'fiction-role',permission:'未取得许可的虚构商业角色占位'}];const used=variant==='bad'?['own','unknown']:['own','allowed'];const rejected=assets.filter(a=>!used.includes(a.id));
     result={assets,used,rejected,credit:'允许素材注明提供者（虚构）'};pass=used.includes('allowed')&&rejected.some(x=>x.id==='unknown')&&rejected.some(x=>x.id==='fiction-role');
    }else{
     const facts=[{text:'三角形有三条边',source:'本课几何定义卡A'},{text:'正方形有四条边',source:'本课几何定义卡B'},{text:'一周有七天',source:'本课日历示例卡C'}];
     const entries=variant==='bad'?facts.map((x,i)=>i===1?{...x,source:''}:x):facts;
     const section=document.createElement('section');const h=document.createElement('h2');h.textContent=id.endsWith('PROJECT')?'私人科普知识展板':'私人科普小海报';section.append(h);
     const list=document.createElement('ul');for(const f of entries){const li=document.createElement('li');li.textContent=f.text+'｜来源：'+f.source;list.append(li)}section.append(list);
     const credit=document.createElement('p');credit.textContent='AI参与：预置模拟示例；素材：本课原创几何卡（无外部授权素材）';section.append(credit);poster.append(section);render(prompt);
     result={entries,domCount:list.children.length,credit:credit.textContent,kind:'离线模拟海报，不发布'};pass=entries.every(f=>f.source)&&list.children.length===3&&credit.textContent.includes('预置模拟')&&credit.textContent.includes('原创');
    }
    document.getElementById('result').textContent=JSON.stringify(result);
    return {pass,result,pageOk:document.documentElement.scrollWidth<=innerWidth};
   },{id,seed,variant,python:actual.results[seed]});
   assert.equal(observed.pass&&observed.pageOk,variant==='good',JSON.stringify({id,seed,variant,width,observed}));rows.push({id,seed,width,variant,observed});
  }
 }
 assert.equal(external.length,0);assert.equal(rejected.length,0);
 const summary={scope:'fixed authored simulated AI outputs; actual trusted Pyodide prints, no external model, real student or publishing',browser:browser.version(),pyodideVersion:actual.version,actualPython:actual.results,localRequests:local.length,externalRequests:external,rejectedRequests:rejected,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'true Python',actual.results.length,'external',external.length)
 await context.close();
}finally{await browser.close();await new Promise(r=>server.close(r))}
