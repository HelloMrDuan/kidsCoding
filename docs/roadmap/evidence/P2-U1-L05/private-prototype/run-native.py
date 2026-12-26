"""Actual native Python and an independent counting/median oracle."""
import json,subprocess,sys,itertools,collections,re,statistics,random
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
env={};exec(ref.rsplit('\nexperiment(base, seed, ordered, show_time)',1)[0],env)
checks=0
for n in range(7):
 for values in itertools.product([-1,0,2],repeat=n):
  a,b=list(values),list(values)
  b_count=env['bubble_sort'](a);i_count=env['insertion_sort'](b)
  assert a==b==sorted(values) and b_count==n*(n-1)//2
  expected=sum(sum(v>x for v in values[:i])+int(any(v<=x for v in values[:i])) for i,x in enumerate(values) if i)
  assert i_count==expected
  checks+=1
# Real data identity, same seed reproducibility, sorted alternative and size.
for n in (5,10,20,50,100,200,400):
 a=env['make_data'](n,42,0);b=env['make_data'](n,42,0);c=env['make_data'](n,42,1)
 assert a==b and a is not b and c==sorted(a)
# Controlled timing unit test, not a performance claim: verify actual trial uses
# fresh copies, exact count and median of an out-of-order elapsed sequence.
clock=iter([0.0,0.5,1.0,1.1,2.0,2.3]);real_clock=env['perf_counter']
env['perf_counter']=lambda:next(clock)
original=[3,1,2];counts,times,ok,med=env['trial'](env['insertion_sort'],original,3)
assert original==[3,1,2] and len(set(counts))==1 and ok and len(times)==3 and abs(med-.3)<1e-10
env['perf_counter']=real_clock
timing_re=re.compile(r'^实测秒：冒泡 \[([0-9., ]+)\] 中位数 ([0-9.]+)；插入 \[([0-9., ]+)\] 中位数 ([0-9.]+)$')
def split(out):
 lines=out.splitlines();rows=[]
 for line in lines:
  if line.startswith('实测秒：'):
   m=timing_re.fullmatch(line);assert m,line
   a,am,b,bm=m.groups()
   for samples,median in [(a,am),(b,bm)]:
    ts=[float(x) for x in samples.split(',')];assert len(ts)==3 and all(t>=0 for t in ts) and abs(statistics.median(ts)-float(median))<=1e-6
   rows.append(line)
 return '\n'.join(line for line in lines if not line.startswith('实测秒：')),rows
student=data['lesson']['practice']['starter'].replace('if False:  # TODO: 根据显示实测时间开关输出真实样本','if show_time:').replace('\nexperiment(base, seed, ordered, show_time)','\nprint("我的公平排序实验")\nexperiment(base, seed, ordered, show_time)')
examples=[{'base':n,'seed':seed,'ordered':o,'show_time':show} for n,seed,o,show in [(5,42,0,1),(5,42,1,1),(10,42,0,1),(10,42,1,1),(20,42,0,1),(20,42,1,1),(8,-3,0,0),(4,42,0,1),(21,42,0,1)]]
practice=[]
for c in examples:
 out=run(student,c);core,timings=split(out)
 assert core=='我的公平排序实验\n'+run(ref,{**c,'show_time':0})
 assert len(timings)==(3 if c['show_time'] and 5<=c['base']<=20 else 0)
 practice.append({'inputs':c,'actual':out,'deterministic':core,'actualTimingRows':len(timings)})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert not any(x.startswith('实测秒：') for x in unrepaired.splitlines())
demo=run(ref,data['lesson']['demo']['inputs']);demo_core,demo_times=split(demo);assert len(demo_times)==3
assert demo_core==run(ref,{**data['lesson']['demo']['inputs'],'show_time':0})
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'practice',len(practice),'real timing rows',sum(x['actualTimingRows'] for x in practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveLists':checks,'medianControlledTestPassed':True,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':demo,'demoDeterministic':demo_core},ensure_ascii=False,indent=2)+'\n')
