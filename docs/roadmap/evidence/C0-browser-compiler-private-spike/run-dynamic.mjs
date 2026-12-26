import {createRequire} from 'node:module';import fs from 'node:fs';import http from 'node:http';import assert from 'node:assert/strict';import crypto from 'node:crypto';
const root=new URL('.',import.meta.url).pathname;const repo=root+'../kidsCoding-restored';const require=createRequire(repo+'/apps/web/package.json');const {chromium}=require('playwright');
const files={'/compiler-worker.mjs':'application/javascript','/runtime-worker.js':'application/javascript','/package/dist/index.js':'application/javascript','/package/dist/clang.js':'application/javascript','/package/dist/lld.js':'application/javascript','/package/dist/clang.wasm':'application/wasm','/package/dist/lld.wasm':'application/wasm','/package/dist/sysroot.tar':'application/octet-stream'};
const requests=[],rejected=[];const csp="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const server=http.createServer((req,res)=>{
 const url=req.url;requests.push(url);
 if(req.method!=='GET'){res.writeHead(405).end();return;}
 if(url==='/'){res.writeHead(200,{'content-type':'text/html','content-security-policy':csp});res.end('<title>Fixed C++ compiler private spike</title>');return;}
 if(!Object.hasOwn(files,url)){rejected.push(url);res.writeHead(404).end();return;}
 res.writeHead(200,{'content-type':files[url],'content-security-policy':csp,'cache-control':'public, max-age=3600'});fs.createReadStream(root+url.slice(1)).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'});
const rows=[]; const external=[];
try{
 const context=await browser.newContext({serviceWorkers:'block'});await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort()}if(u.pathname!=='/'&&!Object.hasOwn(files,u.pathname)){rejected.push(u.pathname);return r.abort()}return r.continue()});const page=await context.newPage();page.on('console',m=>console.log('BROWSER',m.type(),m.text().slice(0,1000)));await page.goto(origin);
 const orig=fs.readFileSync(repo+'/docs/roadmap/evidence/C0-U1-native-engine-spike/l01-hello.cpp','utf8');
 const edit=orig.replace('"Hello, "','"欢迎，"');assert.notEqual(orig,edit);
 const broken=orig.replace('return 0;','return 0');assert.notEqual(orig,broken);
 const fixtureTests=[{name:'original',source:orig,cases:[{stdin:'晓晓示例\n',expected:'Hello, 晓晓示例!\n'},{stdin:'Ada\n',expected:'Hello, Ada!\n'},{stdin:'\n',expected:'输入错误\n'}]}, {name:'edited',source:edit,cases:[{stdin:'晓晓示例\n',expected:'欢迎，晓晓示例!\n'}]}, {name:'syntax',source:broken,cases:[]}, {name:'stop-before-result',source:orig,cases:[],stop:true}, {name:'rerun',source:orig,cases:[{stdin:'再试\n',expected:'Hello, 再试!\n'}]}, {name:'split-utf8',source:'#include <iostream>\nint main(){const char text[]="中";std::cout.write(text,1).flush();std::cout.write(text+1,2).flush();std::cout<<"\\n";}',cases:[{stdin:'',expected:'中\n'}]}, {name:'64-bit-long-long',source:'#include <iostream>\nint main(){long long x=0;std::cin>>x;std::cout<<x+1<<"\\n";}',cases:[{stdin:'4294967296\n',expected:'4294967297\n'}]}];
 for(const trial of fixtureTests){
  console.log('START',trial.name);
  const result=await page.evaluate(async trial=>{
   const worker=new Worker('/compiler-worker.mjs',{type:'module'});
   try{
    if(trial.stop){worker.postMessage({source:trial.source});await new Promise(r=>setTimeout(r,50));worker.terminate();return {stopped:true};}
    const compiled=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('compiler timeout')),45000);worker.onmessage=e=>{clearTimeout(timer);resolve(e.data)};worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message))};worker.postMessage({source:trial.source})});
    if(compiled.error)return {error:compiled.error};
    if(!compiled.module)return {compiled:false,diagnostics:compiled.diagnostics,elapsedMs:compiled.elapsedMs};
    const imports=WebAssembly.Module.imports(compiled.module);
    const runner=new Worker('/runtime-worker.js');
    try{
     const execution=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('runner timeout')),5000);runner.onmessage=e=>{clearTimeout(timer);resolve(e.data)};runner.onerror=e=>{clearTimeout(timer);reject(Error(e.message))};runner.postMessage({module:compiled.module,cases:trial.cases})});
     return{compiled:true,diagnostics:compiled.diagnostics,elapsedMs:compiled.elapsedMs,imports,execution};
    }finally{runner.terminate()}
   }finally{worker.terminate()}
  },trial);
  console.log('RESULT',trial.name,JSON.stringify(result).slice(0,1800));
  assert.ok(!result.error,JSON.stringify(result));if(trial.stop){assert.equal(result.stopped,true)}else if(trial.name==='syntax'){assert.equal(result.compiled,false);assert.match(result.diagnostics,/error.*expected.*;/i)}else{assert.equal(result.compiled,true);assert.ok(!result.execution.error,JSON.stringify(result.execution));assert.equal(result.execution.results.length,trial.cases.length);for(const rr of result.execution.results){assert.equal(rr.actual,rr.expected);assert.equal(rr.exitCode,0);assert.equal(rr.stderr,'');assert.ok(rr.wasmMemoryBytes<=33554432)}}
  rows.push({name:trial.name,sourceSha256:crypto.createHash('sha256').update(trial.source).digest('hex'),result});
 }
 assert.deepEqual(external,[]);assert.deepEqual(rejected,[]);
 fs.writeFileSync(root+'dynamic-browser-receipt.json',JSON.stringify({scope:'seven trusted fixed private compiler cases only; not student source or approved production',browser:await browser.version(),package:'browsercc 0.1.1',loopbackRequests:requests,external,rejected,rows},null,2)+'\n');
 console.log('PASS dynamic compiler: original + edited + real syntax error + canceled worker + rerun + split UTF-8 + 64-bit; no external network');
}finally{await browser.close();await new Promise(r=>server.close(r))}
