import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {chromium} from '../kidsCoding-restored/apps/web/node_modules/playwright/index.mjs';import {cases} from './fixtures.mjs';
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});
const rows=[],external=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812},offline:true});await context.route('**/*',async route=>{external.push(route.request().url());await route.abort()});const page=await context.newPage();
  for(const c of cases)for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent(c[variant],{waitUntil:'load'});
   const observed=await page.evaluate(({id,size,pad,border})=>{
    const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],box=q('.box'),sw=q('.swatch'),nav=q('nav'),row=q('.row'),grid=q('.gallery');const sizeOf=e=>e?.getBoundingClientRect();
    const boxActual=box?{width:sizeOf(box).width,height:sizeOf(box).height,padding:parseFloat(getComputedStyle(box).paddingLeft),border:parseFloat(getComputedStyle(box).borderLeftWidth),sizing:getComputedStyle(box).boxSizing}:null;
    const boxOk=boxActual?.width===size+2*pad+2*border&&boxActual?.height===40+2*pad+2*border&&boxActual.padding===pad&&boxActual.border===border&&boxActual.sizing==='content-box';
    const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0);
    const font=sw?getComputedStyle(sw):null;let contrast=null;if(font){const a=luminance(font.color),b=luminance(font.backgroundColor);contrast=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}
    const textOk=!!font&&parseFloat(font.fontSize)>=18&&parseFloat(font.lineHeight)/parseFloat(font.fontSize)>=1.4&&contrast>=4.5;
    const links=all('nav a');const navHeights=links.map(a=>sizeOf(a).height);const navOk=!!nav&&links.length===2&&getComputedStyle(nav).display==='flex'&&navHeights.every(h=>h>=44)&&links.every(a=>document.getElementById(a.getAttribute('href').slice(1)));
    const positions=all('.row article').map(x=>({x:Math.round(sizeOf(x).x),y:Math.round(sizeOf(x).y),w:Math.round(sizeOf(x).width)}));
    const flexOk=!!row&&getComputedStyle(row).display==='flex'&&getComputedStyle(row).flexWrap==='wrap'&&positions.length===4&&positions.every(x=>x.w===140)&&(innerWidth>=768||new Set(positions.map(x=>x.y)).size>1);
    const gridPositions=all('.gallery article').map(x=>({x:Math.round(sizeOf(x).x),y:Math.round(sizeOf(x).y),w:Math.round(sizeOf(x).width)}));const cols=new Set(gridPositions.map(x=>x.x)).size,expectedCols=innerWidth<600?1:innerWidth<1000?2:3;
    const gridOk=!!grid&&getComputedStyle(grid).display==='grid'&&cols===expectedCols&&gridPositions.every(x=>x.w>0&&x.x+x.w<=innerWidth);
    const responsiveOk=gridOk&&!!q('header')&&!!q('footer')&&links.length===1&&!!document.getElementById(links[0].getAttribute('href').slice(1));
    const pageOk=document.documentElement.scrollWidth<=innerWidth;
    const pass=({ 'W0-U2-L01':boxOk,'W0-U2-L02':textOk,'W0-U2-L03':navOk,'W0-U2-L04':flexOk,'W0-U2-L05':gridOk,'W0-U2-L06':responsiveOk,'W0-U2-PROJECT':responsiveOk&&nav?.getAttribute('aria-label')==='展板导航'&&gridPositions.length===4})[id]===true&&pageOk;
    return {pass,boxActual,contrast,fontSize:font?.fontSize,navHeights,positions,gridPositions,cols,expectedCols,pageOk};
   },c);
   if(c.id==='W0-U2-L03'&&variant==='good'){await page.getByRole('link',{name:'分类二'}).click();assert.equal(await page.evaluate(()=>location.hash),'#b')}
   if(c.id==='W0-U2-PROJECT'&&variant==='good')assert.equal(await page.getByRole('navigation',{name:'展板导航'}).count(),1);
   assert.equal(observed.pass,variant==='good',JSON.stringify({id:c.id,topic:c.topic,variant,width,observed}));
   rows.push({id:c.id,topic:c.topic,width,variant,htmlSha256:createHash('sha256').update(c[variant]).digest('hex'),observed});
  }
  await context.close();
 }
 assert.equal(external.length,0);const summary={scope:'fixed CSS reference examples, not actual classroom or arbitrary learner content',browser:browser.version(),externalRequests:external,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external attempts',external.length);
}finally{await browser.close()}
