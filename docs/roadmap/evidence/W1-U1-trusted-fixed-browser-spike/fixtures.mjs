const topics=['森林','星空','水滴','纸船','图书','种子','山脉','黄昏','风车','彩虹'];
const css='*{box-sizing:border-box}body{font:16px Arial,sans-serif;margin:16px;color:#142e42}button,input,textarea{font:inherit;padding:8px;max-width:100%}button{margin:4px;min-height:44px}textarea{display:block;width:100%;max-width:340px;min-height:100px}p,li{overflow-wrap:anywhere}';
const wrap=(topic,body,script)=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'nonce-w1-fixed\' \'self\'; connect-src \'none\';form-action \'none\';base-uri \'none\'"><title>'+topic+'</title><style>'+css+'</style></head><body><h1>'+topic+'练习</h1>'+body+'<script type="module" nonce="w1-fixed">'+script+'</script></body></html>';
export const cases=topics.flatMap((topic,i)=>{
 const hero={name:topic+'角色',hp:20+i,speed:2+i%3};const heroJSON=JSON.stringify(hero);
 const objBody='<p id="card"></p><button id="hit">减少3点生命</button>';
 const obj='const hero='+heroJSON+';const card=document.getElementById("card");function render(){card.textContent=hero.name+" | HP "+hero.hp+" | speed "+hero.speed;}render();document.getElementById("hit").addEventListener("click",()=>{hero.hp=Math.max(0,hero.hp-3);render();});';
 const arrayBody='<button id="push">加入药水</button><button id="remove">删除药水</button><ul id="bag"></ul>';
 const array='let bag=["地图","药水","钥匙"];const list=document.getElementById("bag");function render(){list.replaceChildren();bag.forEach(x=>{const li=document.createElement("li");li.textContent=x;list.append(li)});}render();document.getElementById("push").onclick=()=>{bag.push("药水");render()};document.getElementById("remove").onclick=()=>{bag=bag.filter(x=>x!=="药水");render()};';
 const counterBody='<p id="damage"></p><button id="a">计数器甲</button><button id="b">计数器乙</button><p id="counts">0,0</p>';
 const counter='import {damage,makeCounter} from "/logic.mjs";document.getElementById("damage").textContent=[damage(5,3),damage(3,5),damage(5,5)].join(",");const ca=makeCounter(),cb=makeCounter();let a=0,b=0;const render=()=>document.getElementById("counts").textContent=a+","+b;document.getElementById("a").onclick=()=>{a=ca();render()};document.getElementById("b").onclick=()=>{b=cb();render()};';
 const moduleBody='<p id="result">等待模块</p>';
 const mod='import {heroCard} from "/logic.mjs";document.getElementById("result").textContent=heroCard('+heroJSON+');';
 const asyncBody='<label for="data">虚构JSON</label><input id="data" value="{&quot;value&quot;:7}"><button id="parse">解析</button><p id="json"></p><button id="load">读取模拟数据</button><button id="ok">模拟成功</button><button id="fail">模拟失败</button><p id="state">待加载</p>';
 const asyncScript='const data=document.getElementById("data"),j=document.getElementById("json"),state=document.getElementById("state");let resolve,reject;document.getElementById("parse").onclick=()=>{try{const parsed=JSON.parse(data.value);j.textContent=String(parsed.value)}catch{j.textContent="JSON错误"}};document.getElementById("load").onclick=async()=>{state.textContent="加载中";try{const value=await new Promise((a,b)=>{resolve=a;reject=b});state.textContent="成功："+value}catch{state.textContent="失败"}};document.getElementById("ok").onclick=()=>resolve?.("虚构资料");document.getElementById("fail").onclick=()=>reject?.(new Error("模拟失败"));';
 const bank=[{question:'1+1等于几？',answer:'2'},{question:'2+3等于几？',answer:'5'}];
 const projectBank=[{question:'天空晴朗时通常是什么颜色？',answer:'蓝'},{question:'一周有几天？',answer:'7'},{question:'3+4等于几？',answer:'7'}];
 const quizBody='<p id="question"></p><label for="answer">虚构答案</label><input id="answer"><button id="grade">判分</button><p id="message"></p><p id="score"></p><textarea id="bank" aria-label="题库JSON"></textarea><button id="export">导出题库JSON</button><button id="import">重开题库JSON</button>';
 const quiz=bank=>'import {grade,parseBank} from "/logic.mjs";let bank='+JSON.stringify(bank)+',index=0,score=0;const q=document.getElementById("question"),a=document.getElementById("answer"),m=document.getElementById("message"),s=document.getElementById("score"),t=document.getElementById("bank");const render=()=>{q.textContent=bank[index]?.question??"已结束";s.textContent=score+"/"+bank.length;};render();document.getElementById("grade").onclick=()=>{if(index>=bank.length)return;try{const point=grade(bank[index],a.value);score+=point;index++;m.textContent=point?"正确":"错误";render();}catch(e){m.textContent=e.message}};document.getElementById("export").onclick=()=>t.value=JSON.stringify(bank);document.getElementById("import").onclick=()=>{try{bank=parseBank(t.value);index=0;score=0;m.textContent="已重开";render()}catch{m.textContent="题库格式错误"}};';
 const models=[
 ['W1-U1-L01',objBody,obj,obj.replace('hero.hp+" | speed','hero.health+" | speed')],
 ['W1-U1-L02',arrayBody,array,array.replace('x!=="药水"','x==="药水"')],
 ['W1-U1-L03',counterBody,counter,counter.replace('cb=makeCounter()','cb=ca')],
 ['W1-U1-L04',moduleBody,mod,mod.replace('/logic.mjs','/missing.mjs')],
 ['W1-U1-L05',asyncBody,asyncScript,asyncScript.replace('state.textContent="失败"','state.textContent="成功"')],
 ['W1-U1-L06',quizBody,quiz(bank),quiz(bank).replace('score+=point','score+=1')],
 ['W1-U1-PROJECT',quizBody,quiz(projectBank),quiz(projectBank).replace('index=0;score=0;m.textContent="已重开"','index=0;m.textContent="已重开"')]
 ];
 return models.map(([id,body,good,bad])=>({id,topic,hero,bank:id.endsWith('PROJECT')?projectBank:bank,good:wrap(topic,body,good),bad:wrap(topic,body,bad)}));
})
