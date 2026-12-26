import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createRequire} from 'node:module';
const repo=process.env.KC_REPO;
const {chromium}=createRequire(repo+'/apps/web/package.json')('playwright');
const pyroot=path.join(repo,'apps/web/node_modules/pyodide');
const sourceRoot=path.join(repo,'examples/blockly/d0');
const units={1:{names:['rainbow','palette','beat','dance','pattern','card'],count:51},2:{names:['plant','moon','sort','balance','energy','expo'],count:50},3:{names:['bridge','alarm','signal','guide','feedback','showcase'],count:49},4:{names:['story','data_anim','museum','access','iteration','fair'],count:55}};
const unit=Number(process.env.KC_UNIT);assert.ok(units[unit]);
const {names,count}=units[unit];
const files=Object.fromEntries([...names.map(n=>n+'_executor.py'),...names.map(n=>'test_'+n+'_executor.py'),(unit===1?'test_u1_silent_boundary.py':'test_u'+unit+'_fixture_boundary.py')].map(n=>[n,fs.readFileSync(path.join(sourceRoot,n),'utf8')]));
const assets={'/pyodide.mjs':'text/javascript','/pyodide.asm.js':'text/javascript','/pyodide.asm.wasm':'application/wasm','/python_stdlib.zip':'application/zip','/pyodide-lock.json':'application/json'};
const local=[],blocked=[];
const server=http.createServer((q,r)=>{
 if(q.method!=='GET'){blocked.push(q.method);r.writeHead(404).end();return}
 if(q.url==='/'){local.push('/');r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'self\';script-src \'self\' \'wasm-unsafe-eval\';connect-src \'self\';style-src \'unsafe-inline\'"><style>body{margin:12px;font:16px Arial}p{overflow-wrap:anywhere}</style><h1>跨学科固定模型（静默、虚构、未发布）</h1><p id="result"></p>');return}
 if(!assets[q.url]){blocked.push(q.url);r.writeHead(404).end();return}
 local.push(q.url);r.writeHead(200,{'content-type':assets[q.url]});fs.createReadStream(pyroot+q.url).pipe(r);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.KC_CHROME||'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});
const rows=[];
try{
 const context=await browser.newContext();
 await context.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin||(u.pathname!=='/'&&!assets[u.pathname])){blocked.push(u.href);await r.abort()}else await r.continue()});
 const page=await context.newPage();
 await page.goto(origin);
 const setup=await page.evaluate(async(files)=>{
  const m=await import('/pyodide.mjs');window.py=await m.loadPyodide({indexURL:location.origin+'/'});
  py.FS.mkdir('/r0');for(const [n,s] of Object.entries(files))py.FS.writeFile('/r0/'+n,s);
  return {version:py.version,tests:JSON.parse(py.runPython(`import sys,io,json,unittest,importlib
sys.path.insert(0,'/r0')
stream=io.StringIO()
result=unittest.TextTestRunner(stream=stream,verbosity=2).run(unittest.defaultTestLoader.discover('/r0'))
json.dumps(dict(run=result.testsRun, failures=len(result.failures),errors=len(result.errors),log=stream.getvalue()))`))};
 },files);
 assert.equal(setup.tests.run,count);assert.equal(setup.tests.failures,0);assert.equal(setup.tests.errors,0);
 for(const width of [375,768,1280]){
  await page.setViewportSize({width,height:812});
  for(const name of names)for(const invalid of [false,true]){
   const result=await page.evaluate(({name,invalid})=>{
    py.globals.set('name',name);py.globals.set('invalid',invalid);
    const actual=JSON.parse(py.runPython(`module=importlib.import_module(name+'_executor')
p=module.correct_program()
if invalid: p=p[1:]
try:
    result=module.run_program(p)
except Exception as e:
    result={'status':'rejected','error':str(e)}
json.dumps(result,ensure_ascii=False)`));
    document.querySelector('#result').textContent=actual.status==='success'?'虚构题卡通过':'虚构题卡拒绝';
    return {actual,layout:document.documentElement.scrollWidth<=innerWidth};
   },{name,invalid});
   assert.equal(result.actual.status,invalid?'rejected':'success');assert.equal(result.layout,true);
   rows.push({name,width,invalid,status:result.actual.status,layout:result.layout});
  }
 }
 assert.deepEqual(blocked,[]);
 const summary={unit,scope:'fixed silent fictional interdisciplinary models only; no audio, real physical control, data collection, publication, arbitrary student source, real classroom or release',browser:browser.version(),pyodide:setup.version,unitTests:setup.tests,rows,externalRequests:blocked,localRequests:local.length};
 fs.writeFileSync(new URL('./u'+unit+'-browser-receipt.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');
 console.log('PASS browser Python tests',setup.tests.run,'interdisciplinary model outcomes',rows.length,'external',blocked.length,'Pyodide',setup.version);
 await context.close();
}finally{await browser.close();await new Promise(r=>server.close(r))}
