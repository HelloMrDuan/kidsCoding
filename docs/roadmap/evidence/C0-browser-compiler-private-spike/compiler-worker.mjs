// Only review-owned fixed fixture submissions in a disposable loopback-only browser.
import {compile} from './package/dist/index.js';
self.onmessage=async ({data})=>{
 try {
  const {source}=data;
  if(typeof source!=='string'||source.length>4096)throw Error('fixture length');
  const start=performance.now();
  const result=await compile({source,fileName:'fixture.cpp',flags:['-std=c++17','-O0','-fno-exceptions','-Wl,--max-memory=33554432','-Wl,-z,stack-size=1048576']});
  self.postMessage({module:result.module,diagnostics:result.compileOutput,elapsedMs:performance.now()-start});
 }catch(e){self.postMessage({error:String(e)})}
};
