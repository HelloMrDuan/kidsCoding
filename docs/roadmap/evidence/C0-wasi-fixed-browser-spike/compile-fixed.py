import pathlib,subprocess,json,hashlib
root=pathlib.Path(__file__).resolve().parent
repo=root.parent/'kidsCoding-restored/docs/roadmap/evidence'
compiler=root/'wasi-sdk-33.0-x86_64-linux/bin/clang++'
flags=['-std=c++17','-Wall','-Wextra','-Werror','-O0','-fno-exceptions','-Wl,--max-memory=33554432','-Wl,-z,stack-size=1048576']
rows=[]
for u in range(1,5):
 src=repo/f'C0-U{u}-native-engine-spike'
 cases=json.loads((src/'native-receipt.json').read_text())['cases']
 for f in sorted(src.glob('*.cpp')):
  name=f'U{u}-{f.stem}';out=root/'compiled'/f'{name}.wasm'
  matches=[{k:c[k] for k in ('stdin','expected')} for c in cases if c['sample']==f.name]
  assert matches,(f,len(cases))
  r=subprocess.run([str(compiler),*flags,str(f),'-o',str(out)],capture_output=True,text=True,timeout=45)
  assert r.returncode==0,(f,r.stderr)
  rows.append({'unit':u,'sample':f.name,'wasmFile':out.name,'sourceSha256':hashlib.sha256(f.read_bytes()).hexdigest(),'wasmSha256':hashlib.sha256(out.read_bytes()).hexdigest(),'wasmBytes':out.stat().st_size,'cases':matches})
  print(name,len(matches),out.stat().st_size,flush=True)
assert len(rows)==28 and sum(len(r['cases']) for r in rows)==182
(root/'compiled/manifest.json').write_text(json.dumps({'toolchain':'wasi-sdk-33.0, clang22.1.0','flags':flags,'fixedSamplesOnly':True,'rows':rows},ensure_ascii=False,indent=2)+'\n')
