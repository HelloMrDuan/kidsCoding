"""Actual Python tracemalloc measurements in separate windows, not fixed byte counts."""
import json,subprocess,sys,itertools,re,statistics
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=8)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs'])
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert all(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(base,show)',1)[0],env)
windows=0
for n in range(1,101):
 expected=n*(n-1)*(2*n-1)//6
 a=env['trials'](n,3)
 for name,results in a.items():
  assert len(results)==3 and all(size==n and value==expected and type(peak) is int and peak>=0 for size,value,peak in results)
  windows+=len(results)
 assert not env['tracemalloc'].is_tracing()
timing_re=re.compile(r'^实测字节：列表 \[([0-9, ]+)\] 中位数 (\d+)；流式 \[([0-9, ]+)\] 中位数 (\d+)$')
def inspect(out):
 deterministic=[];points=[]
 for line in out.splitlines():
  if line.startswith('实测字节：'):
   m=timing_re.fullmatch(line);assert m,line
   a,am,b,bm=m.groups()
   for samples,mid in [(a,am),(b,bm)]:
    vals=[int(x) for x in samples.split(',')];assert len(vals)==3 and min(vals)>=0 and statistics.median(vals)==int(mid)
   points.append((int(am),int(bm)))
  elif not (line.startswith('折线为') or line.startswith('LINE ') or line.startswith('DOT ')):deterministic.append(line)
 if points:
  assert len(points)==3
  scale=max(max(x) for x in points) or 1
  shapes=['LINE 20 285 460 285']
  for j in [0,1]:
   coords=[(70+i*170,285-(18+210*p[j]//scale)) for i,p in enumerate(points)]
   shapes.extend(f'LINE {a} {b} {c} {d}' for (a,b),(c,d) in zip(coords,coords[1:]))
   shapes.extend(f'DOT {x} {y} {5 if j==0 else 9}' for x,y in coords)
  assert [l for l in out.splitlines() if l.startswith(('LINE ','DOT '))]==shapes
 return '\n'.join(deterministic),points
student=data['lesson']['practice']['starter'].replace('show=0  # TODO: 使用实际显示开关','show=show').replace('\nexperiment(base,show)','\nprint("我的Python内存实验")\nexperiment(base,show)')
examples=[{'base':n,'show':s} for n,s in [(5,1),(10,1),(20,1),(40,1),(5,1),(10,0),(15,1),(4,1),(41,1),(10,2)]]
practice=[]
for c in examples:
 out=run(student,c);core,points=inspect(out)
 expected=run(ref,{**c,'show':0}) if c['show'] in (0,1) else run(ref,c)
 assert core=='我的Python内存实验\n'+expected
 assert len(points)==(3 if 5<=c['base']<=40 and c['show']==1 else 0)
 practice.append({'inputs':c,'actual':out,'deterministic':core,'points':points})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert not inspect(unrepaired)[1]
demo=run(ref,data['lesson']['demo']['inputs']);core,points=inspect(demo);assert len(points)==3
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'actual independent windows',windows,'practice',len(practice),'sample rows',sum(len(x['points']) for x in practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'actualIndependentWindows':windows,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':demo,'demoDeterministic':core},ensure_ascii=False,indent=2)+'\n')
