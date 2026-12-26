const topics=['科学卡','读书卡','观察卡','植物卡','星空卡','图形卡','实验卡','音乐知识卡','历史卡','地图卡'];
const shared='*{box-sizing:border-box}body{margin:0;padding:16px;font-family:Arial,sans-serif;background:#fff;color:#13283d}h1{font-size:24px}a{color:#174b79}';
const cards=(topic,n=3)=>Array.from({length:n},(_,i)=>'<article><h2>'+topic+(i+1)+'</h2><p>虚构练习内容</p></article>').join('');
const wrap=(topic,style,body)=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';form-action \'none\';base-uri \'none\'"><title>'+topic+'</title><style>'+shared+style+'</style></head><body><h1>'+topic+'</h1>'+body+'</body></html>';
const responsive='.gallery{display:grid;grid-template-columns:1fr;gap:12px}.gallery article{padding:12px;border:2px solid #26486c;min-width:0}@media(min-width:600px){.gallery{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:1000px){.gallery{grid-template-columns:repeat(3,minmax(0,1fr))}}';
export const cases=topics.flatMap((topic,i)=>{
 const size=180+i*4,pad=8+i,border=2+i%3;
 const box='.box{box-sizing:content-box;width:'+size+'px;height:40px;padding:'+pad+'px;border:'+border+'px solid #234b75;margin:5px}';
 const nav='<nav aria-label="分类导航"><a href="#a">分类一</a><a href="#b">分类二</a></nav><main><section id="a"><h2>分类一</h2><p>示例</p></section><section id="b"><h2>分类二</h2><p>示例</p></section></main>';
 const navStyle='nav{display:flex;flex-wrap:wrap;gap:12px}nav a{display:block;padding:12px;border:2px solid #234b75;text-decoration:none;min-height:44px}';
 const flex='.row{display:flex;gap:12px;flex-wrap:wrap}.row article{flex:0 0 140px;padding:8px;border:1px solid #214b72;min-width:0}';
 const gallery='<main class="gallery">'+cards(topic,6)+'</main>';
 const responsiveBody='<header><nav aria-label="作品导航"><a href="#show">作品</a></nav></header><main id="show" class="gallery">'+cards(topic,6)+'</main><footer>原创虚构作品</footer>';
 const project='<header><nav aria-label="展板导航"><a href="#panel">展板</a></nav></header><main id="panel" class="gallery">'+cards(topic,4)+'</main><footer>离线知识展板</footer>';
 const models=[
 ['W0-U2-L01',box,'<div class="box">盒模型</div>',box.replace('content-box','border-box'),'<div class="box">盒模型</div>'],
 ['W0-U2-L02','.swatch{background:#fff;color:#173951;font-size:20px;line-height:1.5;padding:8px}','<p class="swatch">可阅读的知识文字</p>','.swatch{background:#fff;color:#eee;font-size:10px;line-height:1;padding:8px}','<p class="swatch">可阅读的知识文字</p>'],
 ['W0-U2-L03',navStyle,nav,navStyle.replace('min-height:44px','min-height:20px').replace('padding:12px','padding:0'),nav],
 ['W0-U2-L04',flex,'<main class="row">'+cards(topic,4)+'</main>',flex.replace('flex-wrap:wrap','flex-wrap:nowrap'),'<main class="row">'+cards(topic,4)+'</main>'],
 ['W0-U2-L05',responsive,gallery,responsive.replaceAll('display:grid','display:block'),gallery],
 ['W0-U2-L06',responsive+navStyle,responsiveBody,responsive.replaceAll('repeat(2,minmax(0,1fr))','1fr').replaceAll('repeat(3,minmax(0,1fr))','1fr').replace('grid-template-columns:1fr','grid-template-columns:repeat(3,minmax(0,1fr))')+navStyle,responsiveBody],
 ['W0-U2-PROJECT',responsive+navStyle+'footer{padding:12px;color:#173951}',project,responsive+navStyle+'footer{padding:12px;color:#173951}',project.replace('aria-label="展板导航"','aria-label="错误导航"')]
 ];
 return models.map(([id,css,body,bcss,bbody])=>({id,topic,size,pad,border,good:wrap(topic,css,body),bad:wrap(topic,bcss,bbody)}));
});
