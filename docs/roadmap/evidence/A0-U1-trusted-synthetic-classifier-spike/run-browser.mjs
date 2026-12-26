import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json')('playwright');
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const external=[],rows=[];
try{
 for(const width of [375,768,1280]){
  const ctx=await browser.newContext({viewport:{width,height:812},offline:true});await ctx.route('**/*',async r=>{external.push(r.request().url());await r.abort()});const page=await ctx.newPage();
  for(let seed=0;seed<10;seed++)for(const unit of ['A0-U1-L02','A0-U1-L03','A0-U1-L04','A0-U1-L05','A0-U1-L06','A0-U1-PROJECT'])for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:12px}p{overflow-wrap:anywhere;word-break:break-word}</style><h1>虚构分类教具</h1><canvas width="48" height="48" aria-label="几何样本"></canvas><p id="result"></p>');
   const observed=await page.evaluate(({unit,seed,variant})=>{
    const canvas=document.querySelector('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
    const card=(id,label,rgb,shape='circle',radius=13)=>({id,label,rgb,shape,radius});
    function feature(c) {
     g.fillStyle='#fff';g.fillRect(0,0,48,48);g.fillStyle='rgb('+c.rgb.join(',')+')';if(c.shape==='circle'){g.beginPath();g.arc(24,24,c.radius,0,Math.PI*2);g.fill()}else g.fillRect(24-c.radius,24-c.radius,c.radius*2,c.radius*2);
     const pixels=g.getImageData(0,0,48,48).data;let count=0,sums=[0,0,0];
     for(let i=0;i<pixels.length;i+=4){const r=pixels[i],gr=pixels[i+1],b=pixels[i+2];if(r>245&&gr>245&&b>245)continue;count++;sums[0]+=r;sums[1]+=gr;sums[2]+=b;}
     return [...sums.map(x=>Math.round(x/count)),Math.round(count/(48*48)*255)];
    }
    function classify(train,test,{limit=95,margin=15}={}) {
     const tf=feature(test);const items=train.map(c=>({id:c.id,label:c.label,d:Math.hypot(...feature(c).map((v,i)=>v-tf[i]))})).sort((a,b)=>a.d-b.d);
     if(!items.length)return {label:'请人工确认',distance:null,margin:null,feature:tf};
     const best=items[0],other=items.find(x=>x.label!==best.label),gap=other?other.d-best.d:null;
     const unsure=best.d>limit||gap===null||gap<margin;
     return {label:unsure?'请人工确认':best.label,distance:Math.round(best.d*100)/100,margin:gap===null?null:Math.round(gap*100)/100,feature:tf};
    }
    const classifyDetailed=(train,tests,opts)=>tests.map(c=>({id:c.id,expected:c.label,...classify(train,c,opts)}));
    const tally=a=>({correct:a.filter(x=>x.label===x.expected&&x.label!=='请人工确认').length,expectedMatches:a.filter(x=>x.label===x.expected).length,wrong:a.filter(x=>x.label!==x.expected&&x.label!=='请人工确认').length,review:a.filter(x=>x.label==='请人工确认').length});
    const offset=seed%5;
    let result,pass=false;
    if(unit==='A0-U1-L02'){
     const cards=[{humidity:85,cloud:1,actual:'雨',human:'雨'},{humidity:30,cloud:0,actual:'晴',human:'晴'},{humidity:80,cloud:0,actual:'晴',human:'雨'},{humidity:50,cloud:1,actual:'雨',human:'晴'},{humidity:65,cloud:1,actual:'雨',human:'雨'}];
     const train=[{humidity:90,cloud:1,label:'雨'},{humidity:55,cloud:1,label:'雨'},{humidity:25,cloud:0,label:'晴'},{humidity:70,cloud:0,label:'晴'}];
     const results=cards.map(c=>{const fixed=c.humidity>=70?'雨':'晴';const sorted=train.map(t=>({label:t.label,d:Math.abs(t.humidity-c.humidity)+40*Math.abs(t.cloud-c.cloud)})).sort((a,b)=>a.d-b.d);return{...c,fixed,model:variant==='bad'?c.human:sorted[0].label}});
     result={fictional:true,results,divergences:results.filter(x=>new Set([x.human,x.fixed,x.model]).size>1).length,humanErrors:results.filter(x=>x.human!==x.actual).length,fixedErrors:results.filter(x=>x.fixed!==x.actual).length,modelErrors:results.filter(x=>x.model!==x.actual).length};
     pass=result.divergences>=2&&result.humanErrors===2&&result.fixedErrors===3&&result.modelErrors===0;
    }else if(unit==='A0-U1-L03'){
     const fruit=(id,l,rgb,shape='circle')=>card(id,l,rgb,shape,12);
     const train=Array.from({length:8},(_,i)=>i<4?fruit('tr'+i,'红色水果',[218+i+offset,40+i,35]):fruit('tr'+i,'黄色水果',[220,200+i+offset,45],'square'));
     const tests=[fruit('a','红色水果',[220+offset,43,36]),fruit('b','黄色水果',[218,206+offset,43],'square'),fruit('c','红色水果',[212,38+offset,42]),fruit('u','请人工确认',[120,35,170])];
     result=classifyDetailed(train,tests,variant==='bad'?{limit:1000,margin:0}:{});pass=result.every(x=>x.label===x.expected)&&result.length===4&&result[3].distance>95;
    }else if(unit==='A0-U1-L04'){
     const bright=card('a','苹果',[220,35+offset,35]),plum=card('p','李子',[78,40,88+offset]),shadow=card('test','苹果',[95,35+offset,34]);
     const diverse=[...Array.from({length:3},(_,i)=>card('extra'+i,'苹果',[95+i*4,35+offset,34+i],i===2?'square':'circle',12+i)),bright,plum];
     const badTrain=[bright,plum],duplicates=[bright,plum,{...bright,id:'dup1'},{...bright,id:'dup2'},{...bright,id:'dup3'}];
     const opts={limit:120,margin:10};result={before:classify(badTrain,shadow,opts),duplicates:classify(duplicates,shadow,opts),after:classify(variant==='bad'?duplicates:diverse,shadow,opts),beforeCount:2,afterCount:5};
     pass=result.before.label!=='苹果'&&result.duplicates.label!=='苹果'&&result.after.label==='苹果';
    }else if(unit==='A0-U1-L05'){
     const train=Array.from({length:12},(_,i)=>i<6?card('train'+i,'甲',[220+i,35+offset,35]):card('train'+i,'乙',[215,200+i,45],'square'));
     const tests=Array.from({length:8},(_,i)=>i<4?card('test'+i,'甲',i===3?[95,30,36]:[216+i,38,35]):card('test'+i,'乙',[214,200+i,46],'square'));
     const evalTests=variant==='bad'?train.slice(0,8):tests;const labels=new Set(train.map(x=>x.id));const intersect=evalTests.filter(c=>labels.has(c.id)).length;
     result={train:tally(classifyDetailed(train,train,{})),test:tally(classifyDetailed(train,evalTests,{})),intersect,trainCount:train.length,testCount:evalTests.length};
     pass=result.intersect===0&&result.trainCount===12&&result.testCount===8&&result.train.correct===12&&result.test.correct===7&&result.test.review===1;
    }else{
     const three=unit.endsWith('PROJECT'),names=three?['甲类','乙类','丙类']:['甲类','乙类'];
     const colors=[[215,40,35],[210,200,45],[45,170,70]],shapes=['circle','square','circle'];
     const train=Array.from({length:12},(_,i)=>{const k=i%names.length;return card('tr'+i,names[k],colors[k].map((v,j)=>Math.min(245,v+(j===1?seed%4+i%3:0))),shapes[k])});
     const tests=Array.from({length:7},(_,i)=>{const k=i%names.length;return card('te'+i,names[k],colors[k],shapes[k])});tests.push(card('unknown','请人工确认',[100,50,185],'square'));
     const results=classifyDetailed(train,tests,variant==='bad'?{limit:1000,margin:0}:{});result={synthetic:true,trainCount:train.length,testCount:tests.length,results,tally:tally(results),knownLimit:'只按合成色彩与形状，不能判断真实垃圾类别'};
     pass=result.trainCount===12&&result.tally.correct===7&&result.tally.expectedMatches===8&&result.tally.wrong===0&&result.tally.review===1&&result.results.at(-1).label==='请人工确认';
    }
    document.querySelector('#result').textContent=JSON.stringify(result);return {pass,result,pageOk:document.documentElement.scrollWidth<=innerWidth};
   },{unit,seed,variant});
   assert.equal(observed.pass&&observed.pageOk,variant==='good',JSON.stringify({unit,seed,variant,width,observed}));
   rows.push({unit,seed,variant,width,observed});
  }
  await ctx.close();
 }
 assert.equal(external.length,0);const summary={scope:'authored synthetic geometry/pixel feature toy nearest-neighbor and fictional weather only; not general AI recognition or actual sorting advice',browser:browser.version(),externalRequests:external,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3},originalL01UnitTestsPreviouslyObserved:8};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external',external.length);
}finally{await browser.close()}
