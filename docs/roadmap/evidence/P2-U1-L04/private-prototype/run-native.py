"""Run only the vetted authored prototype in local Python and independently verify sorting."""
import json,subprocess,sys,itertools,collections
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
 assert any(r['negativeDetected'] and r['gate']==i+1 for r in rows)
env={};exec(ref.rsplit('\nexperiment(values, frame)',1)[0],env)
checks=0; unstable=0
for n in range(7):
 for values in itertools.product([-1,0,2],repeat=n):
  original=list(zip(values,range(1,n+1)));before=original.copy()
  a,s=env['selection_sort'](original);b,i=env['insertion_sort'](original)
  expected=sorted(before,key=lambda x:x[0])
  assert original==before
  assert [x[0] for x in a]==sorted(values) and b==expected
  assert collections.Counter(a)==collections.Counter(b)==collections.Counter(before)
  assert len(s)==len(i)==max(1,n)
  assert s[0]==i[0]==before
  for t,state in enumerate(s):
   assert collections.Counter(state)==collections.Counter(before)
   assert [x[0] for x in state[:t]]==sorted(values)[:t]
   if t:
    prev=s[t-1]; j=min(range(t-1,n),key=lambda k:prev[k][0])
    expected_step=prev.copy();expected_step[t-1],expected_step[j]=expected_step[j],expected_step[t-1]
    assert state==expected_step
  for t,state in enumerate(i):
   assert state==sorted(before[:t+1],key=lambda x:x[0])+before[t+1:]
  assert env['is_stable'](b)
  assert env['is_stable'](a)==(a==expected)
  if a!=expected:unstable+=1
  checks+=1
assert unstable>0
example=[(2,1),(2,2),(1,3)]
assert env['selection_sort'](example)[0]==[(1,3),(2,2),(2,1)]
assert env['insertion_sort'](example)[0]==[(1,3),(2,1),(2,2)]
student=data['lesson']['practice']['starter'].replace('stable_insert = False  # TODO: 根据同分标签顺序计算','stable_insert = is_stable(inserted)').replace('\nexperiment(values, frame)','\nprint("我的匿名成绩分析")\nexperiment(values, frame)')
examples=[{'values':[2,2,1],'frame':f} for f in range(3)]+[{'values':[1,2,2],'frame':2},{'values':[5,2,5,1,4,2],'frame':1},{'values':[5,2,5,1,4,2],'frame':5},{'values':[-2,4,-2,0],'frame':3},{'values':[],'frame':0},{'values':[12,11,10,9,8,7,6,5,4,3,2,1],'frame':11},{'values':[2,1],'frame':2}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的匿名成绩分析\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '选择保留同分顺序：否' in practice[0]['actual'] and '插入保留同分顺序：是' in practice[0]['actual']
assert '选择保留同分顺序：是' in practice[3]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '插入保留同分顺序：否' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'unstable selection',unstable,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveLists':checks,'selectionUnstableLists':unstable,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
