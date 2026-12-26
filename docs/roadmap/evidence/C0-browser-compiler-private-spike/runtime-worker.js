// Restricted in-memory WASI preview for the trusted, precompiled fixtures only.
// No arbitrary source compilation, host filesystem, network, subprocess or credentials.
self.onmessage=async({data})=>{
 try{
  const module=data.module;if(!(module instanceof WebAssembly.Module))throw Error("Compiled module only");
  const allowed=['environ_get','environ_sizes_get','fd_close','fd_fdstat_get','fd_prestat_get','fd_prestat_dir_name','fd_read','fd_seek','fd_write','proc_exit'];
  const imports=WebAssembly.Module.imports(module);
  if(imports.some(x=>x.module!=='wasi_snapshot_preview1'||x.kind!=='function'||!allowed.includes(x.name)))throw Error('Unexpected import '+JSON.stringify(imports));
  const results=[];
  for(const trial of data.cases){
   const input=new TextEncoder().encode(trial.stdin);let position=0,instance;
   const output=[],error=[];let total=0,exitCode=0;
   const range=(p,n)=>{p=p>>>0;n=n>>>0;const m=instance.exports.memory.buffer;if(n>m.byteLength||p>m.byteLength-n)throw Error('Bounds');return new Uint8Array(m,p,n)};
   const dv=(p,n)=>{let r=range(p,n);return new DataView(r.buffer,r.byteOffset,r.byteLength)};
   const set32=(p,n)=>dv(p,4).setUint32(0,n,true);
   const pairs=(p,n)=>{if(n<0||n>1024)throw Error('Iovec limit');const v=dv(p,n*8);return Array.from({length:n},(_,i)=>[v.getUint32(i*8,true),v.getUint32(i*8+4,true)])};
   const EXIT=Symbol('exit');
   const wasi={
    environ_get:()=>0,environ_sizes_get:(count,size)=>{set32(count,0);set32(size,0);return 0},
    fd_close:fd=>fd>=0&&fd<=2?0:8,
    fd_fdstat_get:(fd,p)=>{if(fd<0||fd>2)return 8;range(p,24).fill(0);const v=dv(p,24);v.setUint8(0,2);v.setBigUint64(8,fd===0?2n:64n,true);return 0},
    fd_prestat_get:()=>8,fd_prestat_dir_name:()=>8,fd_seek:()=>70,
    fd_read:(fd,p,n,out)=>{if(fd!==0)return 8;let total=0;for(const [base,len] of pairs(p,n)){const count=Math.min(len,input.length-position);range(base,count).set(input.subarray(position,position+count));position+=count;total+=count;if(count<len)break}set32(out,total);return 0},
    fd_write:(fd,p,n,out)=>{if(fd!==1&&fd!==2)return 8;let bytes=0;for(const [base,len] of pairs(p,n)){if(total+len>65536)throw Error('Output cap');(fd===1?output:error).push(range(base,len).slice());total+=len;bytes+=len}set32(out,bytes);return 0},
    proc_exit:(code)=>{exitCode=code;throw EXIT}
   };
   // Stub imports cannot call any host capability.
   instance=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:wasi});
   try{instance.exports._start()}catch(e){if(e!==EXIT)throw e}
   const decode=arrays=>{const d=new TextDecoder('utf-8',{fatal:true});return arrays.map(a=>d.decode(a,{stream:true})).join('')+d.decode()};
   results.push({stdin:trial.stdin,expected:trial.expected,actual:decode(output),stderr:decode(error),exitCode,wasmMemoryBytes:instance.exports.memory.buffer.byteLength});
  }
  self.postMessage({results,imports});
 }catch(e){self.postMessage({error:String(e)})}
};
