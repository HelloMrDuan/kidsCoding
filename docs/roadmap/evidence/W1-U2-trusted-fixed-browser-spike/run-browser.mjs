import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {chromium} from '../kidsCoding-restored/apps/web/node_modules/playwright/index.mjs';import {cases} from './fixtures.mjs';
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});const rows=[],external=[],errors=[];
try{
 for(const width of [375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:812},offline:true});await context.route('**/*',async route=>{external.push(route.request().url());await route.abort()});const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));await page.clock.install({time:new Date('2025-01-01T00:00:00Z')});
  const pixel=(x,y)=>page.locator('#stage').evaluate((c,[x,y])=>Array.from(c.getContext('2d').getImageData(x,y,1,1).data),[x,y]);
  const model=()=>page.evaluate(()=>({...window.model}));const click=s=>page.locator(s).click(),tick=ms=>page.clock.runFor(ms);
  for(const c of cases)for(const variant of ['good','bad']){
   await page.goto('about:blank');await page.setContent(c[variant],{waitUntil:'load'});const observed={};let pass=false;
   if(c.id==='W1-U2-L01'){observed.rect=await pixel(c.x+2,22);observed.circle=await pixel(c.x+12,10);observed.base=await pixel(c.x+8,46);pass=observed.rect.join(',')==='23,107,135,255'&&observed.circle.join(',')==='213,143,49,255'&&observed.base.join(',')==='40,122,70,255'}
   else if(c.id==='W1-U2-L02'){await click('#slow');await tick(260);observed.slow=await model();await click('#fast');await tick(260);observed.fast=await model();observed.old=await pixel(12,42);const a=(observed.slow.x-12)/observed.slow.elapsed,b=(observed.fast.x-12)/observed.fast.elapsed;pass=Math.abs(a-60)<0.01&&Math.abs(b-120)<0.01&&observed.old[3]===0}
   else if(c.id==='W1-U2-L03'){await page.keyboard.down('ArrowRight');await page.keyboard.down('ArrowDown');await tick(100);observed.moved=await model();await page.keyboard.up('ArrowRight');observed.rightReleased=await model();await tick(80);observed.release=await model();await page.keyboard.up('ArrowDown');observed.bothReleased=await model();await tick(80);observed.still=await model();pass=observed.moved.x>40&&observed.moved.y>30&&observed.release.x===observed.rightReleased.x&&observed.release.y>observed.rightReleased.y&&observed.still.x===observed.bothReleased.x&&observed.still.y===observed.bothReleased.y}
   else if(c.id==='W1-U2-L04'){observed.cases=[];for(let j=0;j<6;j++){await click('#next');observed.cases.push((await model()).h)}pass=observed.cases.join(',')==='true,false,false,false,true,false'}
   else if(c.id==='W1-U2-L05'){await tick(48);await click('#pause');observed.paused=await model();await tick(80);observed.held=await model();await click('#pause');await tick(500);observed.over=await model();pass=observed.paused.state==='paused'&&observed.held.score===observed.paused.score&&observed.over.state==='over'&&observed.over.score===12}
   else {await click('#start');await tick(140);observed.bounce=await model();await click('#pause');observed.paused=await model();await tick(80);observed.held=await model();await click('#reset');observed.reset=await model();await click('#miss');await click('#start');await tick(180);observed.miss=await model();pass=observed.bounce.score>=1&&observed.bounce.v<0&&observed.paused.y===observed.held.y&&observed.paused.score===observed.held.score&&observed.reset.score===0&&observed.reset.state==='ready'&&observed.miss.state==='over'&&observed.miss.score===0}
   observed.pageOk=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);pass=pass&&observed.pageOk;assert.equal(pass,variant==='good',JSON.stringify({id:c.id,name:c.name,variant,width,observed}));rows.push({id:c.id,name:c.name,width,variant,sha256:createHash('sha256').update(c[variant]).digest('hex'),observed,pass});
  }
  await context.close();
 }
 assert.equal(external.length,0);assert.equal(errors.length,0);const summary={scope:'fixed authored Canvas reference fixtures only, controlled browser clock, no actual classroom or learner source',browser:browser.version(),externalRequests:external,runtimeErrors:errors,rows,counts:{positive:rows.filter(x=>x.variant==='good').length,negative:rows.filter(x=>x.variant==='bad').length,viewports:3}};
 fs.writeFileSync(new URL('./browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log('PASS',summary.counts,'external',external.length,'errors',errors.length)
}finally{await browser.close()}
