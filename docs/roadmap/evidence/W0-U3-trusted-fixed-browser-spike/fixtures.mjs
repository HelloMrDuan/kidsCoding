const topics=['星空','植物','地理','小实验','历史','数学','图书','阅读','天文','艺术'];
const css='*{box-sizing:border-box}body{margin:16px;font:16px Arial,sans-serif;color:#13283d;background:#fff}button,input{font:inherit;padding:8px}button{min-height:44px;margin:4px}#tile{padding:16px;background:#e8edf2}.blue{background:#176b87!important;color:#fff}li{margin:8px}input{max-width:100%}';
const wrap=(topic,body,script)=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'nonce-fixedlesson\';form-action \'none\';base-uri \'none\'"><title>'+topic+'</title><style>'+css+'</style></head><body><h1>'+topic+'</h1>'+body+'<script nonce="fixedlesson">'+script+'</script></body></html>';
const colorBody='<div id="tile">颜色卡片</div><button id="switch">切换颜色</button>';
const colorScript='const tile=document.getElementById("tile");document.getElementById("switch").addEventListener("click",()=>tile.classList.toggle("blue"));';
const validateBody='<label for="answer">练习数字（1至5）</label><input id="answer" type="number" min="1" max="5" required><button id="check">检查答案</button><p role="status" id="result">待检查</p>';
const validateScript='const input=document.getElementById("answer"),status=document.getElementById("result");document.getElementById("check").addEventListener("click",()=>{const n=input.valueAsNumber;status.textContent=Number.isInteger(n)&&n>=1&&n<=5?"输入有效":"请填1至5的整数";});';
const timerBody='<p id="clock" role="status">3</p><button id="start">开始倒计时</button><button id="reset">重置</button>';
const timerScript='let seconds=3,tick=null;const clock=document.getElementById("clock"),start=document.getElementById("start");const render=()=>clock.textContent=String(seconds);function stop(){if(tick!==null)clearInterval(tick);tick=null;start.disabled=false;}start.addEventListener("click",()=>{if(tick!==null||seconds===0)return;start.disabled=true;tick=setInterval(()=>{seconds--;render();if(seconds===0)stop();},1000);});document.getElementById("reset").addEventListener("click",()=>{stop();seconds=3;render();});';
const favoriteBody='<button data-fav="a" aria-pressed="false">收藏卡片一</button><button data-fav="b" aria-pressed="false">收藏卡片二</button><p id="count" role="status">0</p>';
const favoriteScript='const set=new Set(),buttons=[...document.querySelectorAll("[data-fav]")];for(const b of buttons)b.addEventListener("click",()=>{const key=b.dataset.fav;if(set.has(key))set.delete(key);else set.add(key);b.setAttribute("aria-pressed",String(set.has(key)));document.getElementById("count").textContent=String(set.size);});';
const expandBody='<button id="expand" aria-controls="knowledge" aria-expanded="false">展开知识卡</button><section id="knowledge" hidden><h2>知识卡</h2><p>虚构学习提示。</p></section>';
const expandScript='const button=document.getElementById("expand"),section=document.getElementById("knowledge");button.addEventListener("click",()=>{const open=section.hidden;section.hidden=!open;button.setAttribute("aria-expanded",String(open));});';
const notesBody='<label for="note">虚构阅读笔记</label><input id="note" maxlength="80"><button id="add">添加笔记</button><ul id="notes"></ul>';
const notesScript='const input=document.getElementById("note"),list=document.getElementById("notes");document.getElementById("add").addEventListener("click",()=>{const value=input.value.trim();if(!value)return;const li=document.createElement("li"),span=document.createElement("span"),del=document.createElement("button");span.textContent=value;del.textContent="删除笔记";del.addEventListener("click",()=>li.remove());li.append(span,del);list.append(li);input.value="";});';
export const cases=topics.flatMap(topic=>{
 const models=[
 ['W0-U3-L01',colorBody,colorScript,colorScript.replace('tile.classList.toggle("blue")','tile.classList.add("blue")')],
 ['W0-U3-L02',validateBody,validateScript,validateScript.replace('n>=1','n>=0')],
 ['W0-U3-L03',timerBody,timerScript,timerScript.replace('if(seconds===0)stop();','if(seconds===-1)stop();')],
 ['W0-U3-L04',favoriteBody,favoriteScript,favoriteScript.replace('const key=b.dataset.fav','const key="a"')],
 ['W0-U3-L05',expandBody,expandScript,expandScript.replace('button.setAttribute("aria-expanded",String(open))','button.setAttribute("aria-expanded","false")')],
 ['W0-U3-L06',notesBody,notesScript,notesScript.replace('span.textContent=value','span.textContent=value.slice(0,2)')],
 ['W0-U3-PROJECT',favoriteBody+expandBody+notesBody,favoriteScript+expandScript+notesScript,favoriteScript+expandScript+notesScript.replace('li.remove()','list.replaceChildren()')]
 ];
 return models.map(([id,body,good,bad])=>({id,topic,good:wrap(topic,body,good),bad:wrap(topic,body,bad)}))
});
