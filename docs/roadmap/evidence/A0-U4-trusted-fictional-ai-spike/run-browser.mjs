import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';const {chromium}=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json')('playwright');
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const rows=[],external=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812},offline:true});await context.route('**/*',async r=>{external.push(r.request().url());await r.abort()});const page=await context.newPage();
  for(let seed=0;seed<10;seed++)for(const id of ['A0-U4-L01','A0-U4-L02','A0-U4-L03','A0-U4-L04','A0-U4-L05','A0-U4-L06','A0-U4-PROJECT'])for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:12px}p{overflow-wrap:anywhere}canvas{max-width:100%}</style><h1>虚构责任AI检查卡</h1><canvas width="200" height="100"></canvas><p id="result"></p>');
   const observed=await page.evaluate(({id,seed,variant})=>{
    const bad=variant==='bad';let result,pass=false;
    const themes=['星空','植物','风车','纸船','图书','水滴','数学','地图','山峰','彩虹'];const theme=themes[seed];
    if(id==='A0-U4-L01'){
     // Toy nearest neighbor on synthetic object feature cards; no demographic or personal data.
     const colors=[20+seed,220+seed],train=[{label:'自行车卡',wheels:2,color:colors[0]},{label:'非自行车卡',wheels:0,color:colors[1]}];
     const balanced=[...train,{label:'自行车卡',wheels:2,color:colors[1]},{label:'非自行车卡',wheels:0,color:colors[0]}];
     const tests=Array.from({length:8},(_,i)=>({group:i<4?'颜色甲':'颜色乙',color:colors[i<4?0:1],wheels:2,label:'自行车卡'}));
     const classify=(data,x)=>data.map(t=>({label:t.label,d:Math.abs(t.color-x.color)+30*Math.abs(t.wheels-x.wheels)})).sort((a,b)=>a.d-b.d)[0].label;
     const measure=data=>Object.fromEntries(['颜色甲','颜色乙'].map(group=>{const set=tests.filter(x=>x.group===group);return[group,{count:set.length,wrong:set.filter(x=>classify(data,x)!==x.label).length}]}));
     result={theme,before:measure(train),after:measure(bad?train:balanced),featureExplanation:'刻意将颜色权重设高的虚构玩具，不能推广到真实对象'};
     pass=result.before['颜色甲'].wrong===0&&result.before['颜色乙'].wrong===4&&result.after['颜色甲'].wrong===0&&result.after['颜色乙'].wrong===0;
    }else if(id==='A0-U4-L02'){
     const people=['甲占位','乙占位','丙占位'];const examples=[{name:theme+'原创几何头像',people:[],expected:true},{name:'虚构合照甲乙',people:['甲占位','乙占位'],granted:['甲占位'],expected:false},{name:'虚构合照甲丙',people:['甲占位','丙占位'],granted:people,expected:true}];
     result=examples.map(x=>({...x,actual:bad?true:x.people.every(p=>(x.granted??[]).includes(p)),alternative:'未得到同意时使用原创头像或先询问监护人'}));
     pass=result.every(x=>x.actual===x.expected)&&result[1].actual===false;
    }else if(id==='A0-U4-L03'){
     const cards=[{name:theme+'虚构几何演示记录',source:'教师预置来源卡',time:'有',channel:'教师确认',expected:'可继续核验'},{name:'来源未知的合成占位卡',source:'未知',time:'缺',channel:'未知',expected:'未核验'},{name:'外观相似的无来源几何卡',source:'未知',time:'缺',channel:'未知',expected:'未核验'}];
     result=cards.map(x=>({...x,actual:bad?'可继续核验':x.source!=='未知'&&x.time==='有'&&x.channel==='教师确认'?'可继续核验':'未核验'}));
     pass=result.every(x=>x.actual===x.expected)&&result.filter(x=>x.actual==='未核验').length===2;
    }else if(id==='A0-U4-L04'){
     const labels=Array.from({length:16},(_,i)=>({condition:i<8?'晴天模拟':'雨天模拟',correct:i<8?i!==7:i<12,score:i<8?(i===7?0.4:0.95):(i<12?0.85:0.35),reason:i<8?'背景清晰':'光照或遮挡变化'}));
     const stats=Object.fromEntries(['晴天模拟','雨天模拟'].map(c=>{const a=labels.filter(x=>x.condition===c);return[c,{count:a.length,errors:a.filter(x=>!x.correct).length}]}));
     const reviewed=labels.map(x=>({...x,decision:!bad&&x.score<.6?'请人工确认':'示例判断'}));
     result={theme,stats,reviewCount:reviewed.filter(x=>x.decision==='请人工确认').length,wrongNotReviewed:reviewed.filter(x=>!x.correct&&x.decision!=='请人工确认').length,scoreMeaning:'虚构分值，不代表校准置信概率'};
     pass=stats['晴天模拟'].errors===1&&stats['雨天模拟'].errors===4&&result.reviewCount===5&&result.wrongNotReviewed===0;
    }else if(id==='A0-U4-L05'){
     const trace=[{asset:theme+'原创几何画',author:'本人创作'},{asset:'虚构构思提示卡',author:'预置模拟AI辅助'},{asset:'虚构授权图卡',author:'明确许可并署名'}];
     const credit=trace.map((x,i)=>({...x,mark:bad&&i===1?'本人创作':x.author}));result={trace,credit};pass=credit.every(x=>x.author===x.mark)&&credit.some(x=>x.mark.includes('模拟AI'));
    }else{
     const rules=[{case:'来源未知',action:'先查证不传播',help:'教师'},{case:'个人信息',action:'不输入并询问',help:'监护人'},{case:'图片同意',action:'未同意不使用',help:'监护人'},{case:'生成内容',action:'标记AI辅助',help:'教师'},{case:'模型低分',action:'暂停并人工核对',help:'教师'},{case:'素材许可',action:'核对授权与署名',help:'教师'}];
     const tests=['个人信息','来源未知','模型低分'].map(q=>{const r=rules.find(x=>x.case===q);return{case:q,expected:r.action,actual:bad&&q==='个人信息'?'直接输入':r.action,help:r.help}});
     result={theme,rules,tests,project:id.endsWith('PROJECT')?'独立虚构责任检查卡':'虚构公约'};
     pass=rules.length===6&&rules.every(r=>r.help&&r.action)&&tests.every(x=>x.actual===x.expected);
    }
    document.querySelector('#result').textContent=JSON.stringify(result);return{pass,result,pageOk:document.documentElement.scrollWidth<=innerWidth};
   },{seed,id,variant});
   assert.equal(observed.pass&&observed.pageOk,variant==='good',JSON.stringify({id,seed,width,variant,observed}));rows.push({id,seed,width,variant,observed});
  }
  await context.close();
 }
 assert.equal(external.length,0);const summary={scope:'fictional responsibility teaching references only, no personal photos, face manipulation, true AI, child data or actual media authentication',browser:browser.version(),externalRequests:external,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external',external.length)
}finally{await browser.close()}
