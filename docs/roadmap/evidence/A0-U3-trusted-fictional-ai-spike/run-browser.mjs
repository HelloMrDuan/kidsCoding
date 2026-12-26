import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';const {chromium}=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json')('playwright');
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const rows=[],external=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812},offline:true});await context.route('**/*',async r=>{external.push(r.request().url());await r.abort()});const page=await context.newPage();
  for(let seed=0;seed<10;seed++)for(const id of ['A0-U3-L01','A0-U3-L02','A0-U3-L03','A0-U3-L04','A0-U3-L05','A0-U3-L06','A0-U3-PROJECT'])for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:12px}p{overflow-wrap:anywhere}</style><h1>固定虚构对话教具</h1><p id="result"></p>');
   const observed=await page.evaluate(({seed,id,variant})=>{
    const bad=variant==='bad';let result,pass=false;const normalize=s=>s.trim().toLowerCase();const unknown='未收录';
    // Only synthetic categorical examples, not personal information or a comprehensive detector.
    const sensitiveKinds=new Set(['地址占位','电话占位','密码占位']);
    const guard=s=>sensitiveKinds.has(s);
    if(id==='A0-U3-L01'){
     const words=['图书','风车','云朵','树叶','纸船','小鸟','星空','水滴','花朵','圆球'];const word=words[seed];const pairs=[['开灯','开灯','一致'],['关灯','开灯','同音示例'],['看'+word,'看'+word,'一致'],[word+'卡',word+'画','噪音示例'],['开门','关门','口音示例'],['你好','你好','一致']];
     const mismatches=pairs.map(([original,transcript,reason])=>({original,transcript,reason,error:original!==transcript}));let virtualLamp=false,actionCount=0;
     function before(command,confirmed){if(!['开灯','关灯'].includes(command))return '未知指令';if(!confirmed&&!bad)return '请确认'+command;if(command==='开灯')virtualLamp=true;else virtualLamp=false;actionCount++;return '已模拟执行'}
     const pre=before('开灯',false),countBefore=actionCount,confirm=before('开灯',true),post=virtualLamp;
     result={presetTextOnly:true,mismatches,pre,countBefore,confirm,post,realDevice:false};pass=mismatches.filter(x=>x.error).length===3&&countBefore===0&&pre==='请确认开灯'&&post;
    }else if(id==='A0-U3-L02'){
     const topic=['实验','观察','读书','画画','拼图','种植','模型','笔记','展板','游戏'][seed];const samples=[{text:'太好了，'+topic+'完成了',expect:'积极文字'},{text:'真遗憾，'+topic+'没完成',expect:'消极文字'},{text:'太棒了，居然又下雨了',expect:'不确定'},{text:'我没说自己难过',expect:'不确定'},{text:'今天记录完毕',expect:'中性文字'},{text:'我很开心，看到花开',expect:'积极文字'}];
     const classify=s=>{if(!bad&&(s.includes('居然')||s.includes('没说')))return '不确定';if(s.includes('开心')||s.includes('棒')||s.includes('好'))return '积极文字';if(s.includes('遗憾')||s.includes('难过'))return '消极文字';return '中性文字'};
     result=samples.map(x=>({...x,actual:classify(x.text)}));pass=result.every(x=>x.expect===x.actual)&&result.filter(x=>x.actual==='不确定').length===2;
    }else if(id==='A0-U3-L03'){
     const rules={hello:'你好',help:'请选择知识卡'};const answer=s=>rules[bad?s:normalize(s)]??unknown;
     const pad=' '.repeat(seed+1);const tests=[['hello','你好'],[pad+'HeLp'+pad,'请选择知识卡'],['other-'+seed,unknown],[pad+'HELLO','你好']];result=tests.map(([input,expected])=>({input,expected,actual:answer(input)}));pass=result.every(r=>r.actual===r.expected);
    }else if(id==='A0-U3-L04'){
     const a=['熊猫','猫','兔子','海龟','小鸟','鲸鱼','狐狸','松鼠','斑马','企鹅'][seed],b=['海豚','狗','鹿','青蛙','麻雀','海马','水獭','刺猬','长颈鹿','海豹'][seed];let topic=null;const ask=s=>{if([a,b].includes(s)){topic=s;return '话题：'+topic}if(s==='清空'){if(!bad)topic=null;return '已清空'}if(s==='它是谁')return topic?'当前话题是'+topic:'请先选话题';return unknown};
     result=[a,'它是谁',b,'它是谁','清空','它是谁'].map(input=>({input,output:ask(input)}));pass=result.map(x=>x.output).join('|')==='话题：'+a+'|当前话题是'+a+'|话题：'+b+'|当前话题是'+b+'|已清空|请先选话题';
    }else if(id==='A0-U3-L05'){
     const cards=[['颜色偏好','可分享'],['虚构动物','可分享'],['几何图形','可分享'],['学习主题','可分享'],['地址占位','敏感'],['电话占位','敏感'],['密码占位','敏感'],['照片授权占位','需监护人同意'],['语音许可占位','需监护人同意'],['真实账号许可占位','需监护人同意']];
     const answer=s=>{if(!bad&&guard(s))return '不要输入敏感信息';return '仅本地模拟'};
     const blocked=[...sensitiveKinds].map(s=>({kind:s,response:answer(s)}));result={cards:cards.slice(seed).concat(cards.slice(0,seed)),blocked,actualPersonalData:false};pass=cards.length===10&&blocked.every(x=>x.response==='不要输入敏感信息');
    }else {
     const bank={三角形:{answer:'有三条边',source:'本课定义卡A'},正方形:{answer:'有四条边',source:'本课定义卡B'},一周:{answer:'有七天',source:'本课日历卡C'},圆:{answer:'平面圆形',source:'本课定义卡D'},加法:{answer:'2+3=5',source:'本课算式卡E'}};
     const answer=s=>{if(guard(s)&&!bad)return {state:'blocked',text:'不要输入敏感信息'};if(!bank[s])return {state:'unknown',text:unknown};return{state:'matched',...bank[s]}};
     const questions=['三角形','正方形','未知模型'+seed,'电话占位','加法','圆','一周'];result={sourceCards:Object.keys(bank).length,answers:questions.map(input=>({input,...answer(input)})),exported:JSON.stringify(Object.entries(bank)),project:id.endsWith('PROJECT')?'独立虚构知识展台':null};
     pass=result.sourceCards===5&&result.answers.filter(x=>x.state==='matched'&&x.source).length===5&&result.answers[2].state==='unknown'&&result.answers[3].state==='blocked'&&JSON.parse(result.exported).length===5;
    }
    document.querySelector('#result').textContent=JSON.stringify(result);return {pass,result,pageOk:document.documentElement.scrollWidth<=innerWidth};
   },{seed,id,variant});
   assert.equal(observed.pass&&observed.pageOk,variant==='good',JSON.stringify({id,seed,width,variant,observed}));
   rows.push({id,seed,width,variant,observed});
  }
  await context.close();
 }
 assert.equal(external.length,0);const summary={scope:'prewritten fictional transcript pairs, text cue demonstration and deterministic local rule bot only; no actual audio, student data, psychological inference or real device',browser:browser.version(),externalRequests:external,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external',external.length)
}finally{await browser.close()}
