// Original synthetic local HTML fixtures; never render learner-provided HTML.
const topics=['树叶观察','月相记录','纸船实验','图书角','彩虹笔记','石头分类','星座卡片','水滴实验','种子成长','风车记录'];
const image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64" viewBox="0 0 96 64"><rect width="96" height="64" fill="#dceef4"/><circle cx="48" cy="32" r="20" fill="#157a45"/></svg>');
const wrap=(title,body)=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; form-action \'none\'; base-uri \'none\'"><title>'+title+'</title></head><body>'+body+'</body></html>';
export const cases=topics.flatMap(topic=>{
 const title=topic+'小站',description='这里记录'+topic+'的发现。',detail='继续观察，记录变化。',alt='蓝色背景上的绿色圆形';
 const nav='<nav aria-label="知识导航"><a href="#intro">介绍</a> <a href="#notes">笔记</a></nav>';
 const sections='<section id="intro"><h2>介绍</h2><p>'+description+'</p></section><section id="notes"><h2>笔记</h2><p>'+detail+'</p></section>';
 const form='<form><label for="choice">学习主题</label> <select id="choice" name="topic" required><option value="">请选择</option><option value="plants">植物</option><option value="sky">天空</option></select> <button type="submit">确认选择</button></form>';
 const img='<img src="'+image+'" width="96" height="64" alt="'+alt+'">';
 const models=[
 ['W0-U1-L01','<h1>'+title+'</h1><p>'+description+'</p>','<span>'+title+'</span><p>'+description+'</p>'],
 ['W0-U1-L02','<h1>'+title+'</h1><h2>第一部分</h2><p>'+description+'</p><h2>第二部分</h2><p>'+detail+'</p>','<h1>'+title+'</h1><h3>第一部分</h3><p>'+description+'</p><h2>第二部分</h2><p>'+detail+'</p>'],
 ['W0-U1-L03','<h1>'+title+'</h1>'+img+'<p>'+description+'</p>','<h1>'+title+'</h1>'+img.replace('alt="'+alt+'"','alt=""')+'<p>'+description+'</p>'],
 ['W0-U1-L04','<header><h1>'+title+'</h1></header>'+nav+'<main>'+sections+'</main><footer>离线知识卡</footer>','<header><h1>'+title+'</h1></header>'+nav.replace('#notes','#missing')+'<main>'+sections+'</main><footer>离线知识卡</footer>'],
 ['W0-U1-L05','<h1>'+title+'</h1>'+form,'<h1>'+title+'</h1>'+form.replace(' required','')],
 ['W0-U1-L06','<header><h1>'+title+'</h1></header>'+nav+'<main>'+sections+img+'</main><footer>离线知识卡</footer>','<header><h1>'+title+'</h1></header>'+nav+'<main>'+sections.replace('id="notes"','id="intro"')+img+'</main><footer>离线知识卡</footer>'],
 ['W0-U1-PROJECT','<header><h1>'+title+'</h1></header>'+nav+'<main>'+sections+img+form+'</main><footer>虚构的学习探索站</footer>','<header><h1>'+title+'</h1></header>'+nav+'<main>'+sections+img+form.replace('for="choice"','for="missing"')+'</main><footer>虚构的学习探索站</footer>']
 ];
 return models.map(([id,good,bad])=>({id,title,description,detail,alt,good:wrap(title,good),bad:wrap(title,bad)}));
});
