import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {chromium} from '../kidsCoding-restored/apps/web/node_modules/playwright/index.mjs';
import {cases} from './fixtures.mjs';
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});
const rows=[];const external=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812},offline:true});
  await context.route('**/*',async route=>{external.push(route.request().url());await route.abort()});
  const page=await context.newPage();
  for(const c of cases)for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent(c[variant],{waitUntil:'load'});
   const observed=await page.evaluate(({id,title,description,detail,alt})=>{
    const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));const h=q('h1'),p=all('p');
    const hOk=h?.textContent===title&&all('h1').length===1;
    const pOk=p.some(x=>x.textContent===description);
    const titleDistinct=hOk&&pOk&&parseFloat(getComputedStyle(h).fontSize)>parseFloat(getComputedStyle(p[0]).fontSize);
    const headings=all('main h2, body > h2').map(x=>x.textContent);
    const sections=all('section'),ids=all('[id]').map(x=>x.id);const nav=q('nav');
    const navOk=!!nav&&!!q('header')&&!!q('main')&&!!q('footer')&&all('nav a').length===2&&all('nav a').every(a=>{const href=a.getAttribute('href');return href?.startsWith('#')&&ids.filter(x=>x===href.slice(1)).length===1;});
    const image=q('img');const imageOk=!!image&&image.complete&&image.naturalWidth===96&&image.naturalHeight===64&&image.getAttribute('alt')===alt;
    const f=q('form'),s=q('select');let formOk=false,emptyValid=null,filledValid=null,labelOk=false,formData=null;
    if(f&&s){labelOk=!!s.labels&&Array.from(s.labels).some(x=>x.textContent==='学习主题');emptyValid=f.checkValidity();s.value='plants';filledValid=f.checkValidity();formData=new FormData(f).get('topic');formOk=labelOk&&!emptyValid&&filledValid&&formData==='plants'&&all('input').length===0;}
    const pageOk=document.title===title&&document.documentElement.lang==='zh-CN'&&document.documentElement.scrollWidth<=innerWidth;
    const pass={
     'W0-U1-L01':titleDistinct,
     'W0-U1-L02':hOk&&headings.join('|')==='第一部分|第二部分'&&p.length===2&&p[0].textContent===description&&p[1].textContent===detail,
     'W0-U1-L03':hOk&&pOk&&imageOk,
     'W0-U1-L04':hOk&&navOk&&sections.length===2,
     'W0-U1-L05':hOk&&formOk,
     'W0-U1-L06':hOk&&navOk&&sections.length===2&&imageOk,
     'W0-U1-PROJECT':hOk&&pOk&&navOk&&imageOk&&formOk
    }[id]===true&&pageOk;
    return {pass,titleDistinct,headings,navOk,imageOk,formOk,labelOk,emptyValid,filledValid,formData,pageOk};
   },c);
   if(c.id==='W0-U1-L03'&&variant==='good')assert.equal(await page.getByRole('img',{name:c.alt}).count(),1);
   if(c.id==='W0-U1-L04'&&variant==='good'){await page.getByRole('link',{name:'笔记'}).click();assert.equal(await page.evaluate(()=>location.hash),'#notes')}
   if(c.id==='W0-U1-L05'&&variant==='good'){assert.equal(await page.getByLabel('学习主题').count(),1);await page.getByLabel('学习主题').selectOption('sky');assert.equal(await page.getByLabel('学习主题').inputValue(),'sky');}
   assert.equal(observed.pass,variant==='good',JSON.stringify({id:c.id,title:c.title,variant,width,observed}));
   rows.push({id:c.id,title:c.title,variant,width,htmlSha256:createHash('sha256').update(c[variant]).digest('hex'),observed});
  }
  await context.close();
 }
 assert.equal(external.length,0);
 const summary={scope:'trusted fixed original HTML only; not a production learner sandbox or classroom',browser:browser.version(),externalRequests:external,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');
 console.log('PASS',summary.counts,'external attempts',external.length);
}finally{await browser.close()}
