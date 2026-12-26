import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {chromium} from '../kidsCoding-restored/apps/web/node_modules/playwright/index.mjs';import {cases} from './fixtures.mjs';
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const rows=[],external=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812},offline:true});await context.route('**/*',async route=>{external.push(route.request().url());await route.abort()});const page=await context.newPage();
  for(const c of cases)for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent(c[variant],{waitUntil:'load'});
   const observed=await page.evaluate(({id,rawBytes,smallBytes})=>{
    const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];const links=all('nav a'),ids=all('[id]').map(e=>e.id);
    const linkOk=links.length>0&&links.every(a=>{const h=a.getAttribute('href');return h?.startsWith('#')&&ids.filter(v=>v===h.slice(1)).length===1});
    const structureOk=!!q('header')&&!!q('main')&&!!q('footer')&&all('h1').length===1&&all('main section').length===3&&linkOk;
    const positions=all('.cards article').map(e=>({x:Math.round(e.getBoundingClientRect().x),y:Math.round(e.getBoundingClientRect().y),w:Math.round(e.getBoundingClientRect().width)}));const cols=new Set(positions.map(p=>p.x)).size,expectedCols=innerWidth<600?1:innerWidth<1000?2:3;
    const layoutOk=positions.length===6&&cols===expectedCols&&positions.every(p=>p.w>0&&p.x+p.w<=innerWidth);
    const raw=q('#raw'),small=q('#small');let equalPixels=null,bytes=null;
    if(raw&&small&&raw.naturalWidth&&small.naturalWidth){const pixel=e=>{const canvas=document.createElement('canvas');canvas.width=e.naturalWidth;canvas.height=e.naturalHeight;const ctx=canvas.getContext('2d');ctx.drawImage(e,0,0);return Array.from(ctx.getImageData(0,0,canvas.width,canvas.height).data)};const a=pixel(raw),b=pixel(small);equalPixels=a.length===b.length&&a.every((v,i)=>v===b[i]);bytes=[atob(raw.src.split(',')[1]).length,atob(small.src.split(',')[1]).length];}
    const imageOk=equalPixels===true&&bytes?.[0]===rawBytes&&bytes?.[1]===smallBytes&&smallBytes<rawBytes;
    const image=q('main img'),offlineOk=!!image&&image.complete&&image.naturalWidth===48&&image.naturalHeight===32&&!!image.getAttribute('alt')&&linkOk;
    const simulatedRelease=structureOk&&all('form,input,script').length===0&&q('footer')?.textContent.includes('未上线')&&ids.length===new Set(ids).size;
    const projectOk=offlineOk&&!!q('header')&&!!q('footer')&&all('section').length===2;
    const pageOk=document.documentElement.scrollWidth<=innerWidth;
    const pass=({'W0-U4-L01':structureOk,'W0-U4-L02':layoutOk,'W0-U4-L03':imageOk,'W0-U4-L04':true,'W0-U4-L05':offlineOk,'W0-U4-L06':simulatedRelease,'W0-U4-PROJECT':projectOk})[id]===true&&pageOk;
    return {pass,linkOk,structureOk,cols,expectedCols,positions,equalPixels,bytes,rawBytes,smallBytes,offlineOk,simulatedRelease,pageOk};
   },c);
   if(c.id==='W0-U4-L04'){
    const focus=()=>page.evaluate(()=>document.activeElement.id);
    await page.keyboard.press('Tab');observed.firstFocus=await focus();await page.keyboard.press('Tab');observed.secondFocus=await focus();await page.keyboard.press('Enter');observed.hash=await page.evaluate(()=>location.hash);observed.pass=observed.pass&&observed.firstFocus==='one'&&observed.secondFocus==='two'&&observed.hash==='#b';
   }
   if(c.id==='W0-U4-L05'&&variant==='good'){await page.getByRole('link',{name:'图卡'}).click();assert.equal(await page.evaluate(()=>location.hash),'#local')}
   assert.equal(observed.pass,variant==='good',JSON.stringify({id:c.id,topic:c.topic,variant,width,observed}));
   rows.push({id:c.id,topic:c.topic,width,variant,htmlSha256:createHash('sha256').update(c[variant]).digest('hex'),observed});
  }
  await context.close();
 }
 assert.equal(external.length,0);const summary={scope:'fixed private local offline HTML/CSS reference, no actual release or student data',browser:browser.version(),externalRequests:external,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external attempts',external.length);
}finally{await browser.close()}
