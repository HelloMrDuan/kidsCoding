import {deflateSync} from 'node:zlib';
const topics=['星光社','纸艺社','阅读社','植物社','科学社','手工社','棋艺社','绘画社','摄影知识社','探索社'];
const table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function chunk(type,bytes){const label=Buffer.from(type),length=Buffer.alloc(4);length.writeUInt32BE(bytes.length);let crc=0xffffffff;for(const v of Buffer.concat([label,bytes]))crc=table[(crc^v)&255]^(crc>>>8);const end=Buffer.alloc(4);end.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([length,label,bytes,end])}
function png(level,variant=0){const w=48,h=32,header=Buffer.alloc(13);header.writeUInt32BE(w,0);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;
 const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*(w*4+1)+1+x*4,v=(x<24?0:1)^(y<16?0:1);raw[i]=v?23:186;raw[i+1]=v?107:220;raw[i+2]=v?135:238;raw[i+3]=255;}if(variant)raw[1]=55;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw,{level})),chunk('IEND',Buffer.alloc(0))]);}
const normal=png(0),compressed=png(9),altered=png(9,1),src=b=>'data:image/png;base64,'+b.toString('base64');
const css='*{box-sizing:border-box}body{margin:0;padding:16px;font:16px Arial,sans-serif;color:#142e42;background:#fff}h1{font-size:24px}nav{display:flex;gap:12px;flex-wrap:wrap}a{color:#174b79;padding:6px}main{min-width:0}img{max-width:100%;height:auto}footer{margin-top:16px}';
const responsive='.cards{display:grid;grid-template-columns:1fr;gap:12px}.cards article{padding:12px;border:2px solid #234b75;min-width:0}@media(min-width:600px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:1000px){.cards{grid-template-columns:repeat(3,minmax(0,1fr))}}';
const wrap=(topic,body,style='')=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:;style-src \'unsafe-inline\';form-action \'none\';base-uri \'none\'"><title>'+topic+'</title><style>'+css+style+'</style></head><body>'+body+'</body></html>';
export const cases=topics.flatMap(topic=>{
 const nav='<nav aria-label="网站目录"><a href="#home">首页</a><a href="#intro">社团介绍</a><a href="#activity">活动展示</a></nav>';
 const body='<header><h1>'+topic+'（虚构练习）</h1>'+nav+'</header><main><section id="home"><h2>首页</h2><p>原创离线样例</p></section><section id="intro"><h2>社团介绍</h2><p>虚构兴趣活动</p></section><section id="activity"><h2>活动展示</h2><p>知识卡片展示</p></section></main><footer>模拟发布检查，未上线</footer>';
 const cards='<header><h1>'+topic+'</h1></header><main class="cards">'+Array.from({length:6},(_,i)=>'<article><h2>活动卡'+(i+1)+'</h2><p>离线示例</p></article>').join('')+'</main>';
 const imgs='<h1>图像优化实验</h1><img id="raw" src="'+src(normal)+'" alt="原始几何图"><img id="small" src="'+src(compressed)+'" alt="压缩几何图">';
 const keyboard='<header><h1>'+topic+'</h1><nav aria-label="键盘导航"><a id="one" href="#a">介绍</a><a id="two" href="#b">活动</a></nav></header><main><section id="a"><h2>介绍</h2></section><section id="b"><h2>活动</h2></section></main>';
 const offline='<header><h1>'+topic+'</h1><nav aria-label="离线目录"><a href="#local">图卡</a></nav></header><main id="local"><h2>本地图卡</h2><img src="'+src(compressed)+'" alt="原创几何图卡"></main><footer>无需联网</footer>';
 const project='<header><h1>'+topic+'知识展（虚构）</h1><nav aria-label="展览目录"><a href="#poster">展板</a><a href="#notes">说明</a></nav></header><main><section id="poster"><h2>展板</h2><img src="'+src(compressed)+'" alt="原创双色几何图"></section><section id="notes"><h2>说明</h2><p>离线预览，不发布真实资料。</p></section></main><footer>发布前复核</footer>';
 const models=[
 ['W0-U4-L01',body,body.replace('#activity','#missing'),'',''],
 ['W0-U4-L02',cards,cards,responsive,responsive.replaceAll('repeat(2,minmax(0,1fr))','1fr').replaceAll('repeat(3,minmax(0,1fr))','1fr').replace('grid-template-columns:1fr','grid-template-columns:repeat(3,minmax(0,1fr))')],
 ['W0-U4-L03',imgs,imgs.replace(src(compressed),src(altered)),'',''],
 ['W0-U4-L04',keyboard,keyboard.replace('id="two"','id="two" tabindex="-1"'),'',''],
 ['W0-U4-L05',offline,offline.replace(src(compressed),'data:image/png;base64,AAAA'),'',''],
 ['W0-U4-L06',body,body.replace('id="activity"','id="intro"'),'',''],
 ['W0-U4-PROJECT',project,project.replace('alt="原创双色几何图"','alt=""'),'','']
 ];return models.map(([id,g,b,gs,bs])=>({id,topic,good:wrap(topic,g,gs),bad:wrap(topic,b,bs),rawBytes:normal.length,smallBytes:compressed.length}));
});
