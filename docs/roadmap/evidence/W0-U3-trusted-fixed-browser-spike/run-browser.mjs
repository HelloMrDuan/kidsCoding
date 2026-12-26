import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {chromium} from '../kidsCoding-restored/apps/web/node_modules/playwright/index.mjs';import {cases} from './fixtures.mjs';
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const rows=[],external=[],runtimeErrors=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812},offline:true});await context.route('**/*',async route=>{external.push(route.request().url());await route.abort()});const page=await context.newPage();page.on('pageerror',e=>runtimeErrors.push(String(e)));await page.clock.install({time:new Date('2025-01-01T00:00:00Z')});
  for(const c of cases)for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent(c[variant],{waitUntil:'load'});const observed={};let pass=false;
   const click=id=>page.locator(id).click(),status=id=>page.locator(id).textContent(),attr=(s,n)=>page.locator(s).getAttribute(n);
   const note=async value=>{await page.locator('#note').fill(value);await click('#add');};
   if(c.id==='W0-U3-L01'){
    const bg=()=>page.locator('#tile').evaluate(el=>getComputedStyle(el).backgroundColor);
    observed.before=await bg();await click('#switch');observed.on=await bg();await click('#switch');observed.off=await bg();pass=observed.on!==observed.before&&observed.off===observed.before;
   }else if(c.id==='W0-U3-L02'){
    await page.locator('#answer').fill('0');await click('#check');observed.invalid=await status('#result');await page.locator('#answer').fill('3');await click('#check');observed.valid=await status('#result');pass=observed.invalid==='请填1至5的整数'&&observed.valid==='输入有效';
   }else if(c.id==='W0-U3-L03'){
    await click('#start');await page.clock.runFor(1000);observed.one=await status('#clock');await page.clock.runFor(3500);observed.done=await status('#clock');observed.enabled=await page.locator('#start').isEnabled();await click('#reset');observed.reset=await status('#clock');pass=observed.one==='2'&&observed.done==='0'&&observed.enabled&&observed.reset==='3';
   }else if(c.id==='W0-U3-L04'){
    await click('[data-fav="a"]');await click('[data-fav="b"]');observed.both=await status('#count');await click('[data-fav="a"]');observed.one=await status('#count');observed.b=await attr('[data-fav="b"]','aria-pressed');pass=observed.both==='2'&&observed.one==='1'&&observed.b==='true';
   }else if(c.id==='W0-U3-L05'){
    observed.initial=await page.locator('#knowledge').isVisible();await click('#expand');observed.open=await page.locator('#knowledge').isVisible();observed.aria=await attr('#expand','aria-expanded');await click('#expand');observed.closed=!(await page.locator('#knowledge').isVisible());pass=!observed.initial&&observed.open&&observed.aria==='true'&&observed.closed;
   }else if(c.id==='W0-U3-L06'){
    await note('观察到<标记>');observed.text=await status('#notes li span');observed.noElements=await page.locator('#notes li span *').count();await click('#notes li button');observed.remaining=await page.locator('#notes li').count();pass=observed.text==='观察到<标记>'&&observed.noElements===0&&observed.remaining===0;
   }else if(c.id==='W0-U3-PROJECT'){
    await click('[data-fav="a"]');await click('#expand');await note('第一条虚构笔记');await note('第二条虚构笔记');observed.before=await page.locator('#notes li').count();await page.locator('#notes li button').first().click();observed.after=await page.locator('#notes li').count();observed.favorite=await status('#count');observed.expanded=await attr('#expand','aria-expanded');pass=observed.before===2&&observed.after===1&&observed.favorite==='1'&&observed.expanded==='true';
   }
   observed.pageOk=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
   pass=pass&&observed.pageOk;
   assert.equal(pass,variant==='good',JSON.stringify({id:c.id,topic:c.topic,variant,width,observed}));
   rows.push({id:c.id,topic:c.topic,width,variant,htmlSha256:createHash('sha256').update(c[variant]).digest('hex'),pass,observed});
  }
  await context.close();
 }
 assert.equal(external.length,0);assert.equal(runtimeErrors.length,0);
 const summary={scope:'fixed authored JS interaction reference examples with offline browser; no arbitrary learner code',browser:browser.version(),externalRequests:external,runtimeErrors,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external attempts',external.length,'runtime errors',runtimeErrors.length);
}finally{await browser.close()}
