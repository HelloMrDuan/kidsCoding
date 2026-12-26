"""Actual divide-and-conquer max with independent interval oracle."""
import json,subprocess,sys,itertools
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=3)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs'])
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(values)',1)[0],env)
checks=0
for n in range(1,8):
 for values in itertools.product([-5,0,7],repeat=n):
  a=list(values);before=a.copy();trace=[]
  answer=env['maximum'](a,0,n,0,trace)
  assert answer==max(values) and a==before and len(trace)==2*n-1
  assert all(v==max(values[lo:hi]) and 0<=lo<hi<=n for lo,hi,v,l in trace)
  assert sum(hi-lo==1 for lo,hi,v,l in trace)==n
  assert trace[-1]==[0,n,answer,0]
  expected=[]
  stack=[(0,n,0,False)]
  while stack:
   lo,hi,l,done=stack.pop()
   if done or hi-lo==1:expected.append([lo,hi,max(values[lo:hi]),l]);continue
   mid=(lo+hi)//2
   stack.extend([(lo,hi,l,True),(mid,hi,l+1,False),(lo,mid,l+1,False)])
  assert trace==expected
  checks+=1
student=data['lesson']['practice']['starter'].replace('count=0  # TODO: 统计每次真实递归返回记录','count=len(trace)').replace('\nexperiment(values)','\nprint("我的分治实验")\nexperiment(values)')
examples=[[-5,-2,-8],[-9],[4,9,2,5,12],[-6,-2,-3,-9,-4,-1],[],[7,7,3],[0,-1,0],list(range(-12,0)),[1,2,3,4,5,6],[6,5,4,3,2,1]]
practice=[]
for v in examples:
 c={'values':v};out=run(student,c);assert out=='我的分治实验\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '最大值：-2' in practice[0]['actual'] and '递归调用次数：5' in practice[0]['actual']
assert '递归调用次数：23' in practice[7]['actual']
unrepaired=run(data['lesson']['practice']['starter'],{'values':examples[0]});assert '递归调用次数：0' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive nonempty arrays',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveLists':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
