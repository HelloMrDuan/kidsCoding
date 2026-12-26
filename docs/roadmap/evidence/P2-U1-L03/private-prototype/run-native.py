"""Execute only authored, fixed prototype sources in local CPython."""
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
checks=0
for n in range(7):
 for values in itertools.product([-1,0,2],repeat=n):
  a=list(values);before=a.copy();result,passes,frames=env['bubble_sort'](a)
  expected=sorted(before); assert a==before and result==expected and collections.Counter(result)==collections.Counter(before)
  inversions=sum(x>y for i,x in enumerate(before) for y in before[i+1:])
  assert sum(map(len,passes))==inversions
  assert len(passes)==max(0,n-1) and len(frames)==1+n*(n-1)//2
  assert frames[0]==(0,-1,-1,False,before)
  prev=before.copy()
  bypass=[[] for _ in passes]
  for turn,l,r,swapped,new in frames[1:]:
   assert r==l+1 and 0<=l<r<n and 1<=turn<=n-1
   assert swapped==(prev[l]>prev[r])
   expected_next=prev.copy()
   if swapped: expected_next[l],expected_next[r]=expected_next[r],expected_next[l];bypass[turn-1].append([l,r])
   assert new==expected_next
   prev=new.copy()
  assert bypass==passes and prev==expected
  checks+=1
student=data['lesson']['practice']['starter'].replace('total = 0  # TODO: 从各趟交换记录累计次数','total = sum(len(pairs) for pairs in passes)').replace('\nexperiment(values, frame)','\nprint("我的排序机器人")\nexperiment(values, frame)')
examples=[{'values':[3,2,1],'frame':i} for i in range(4)]+[{'values':[1,2,3],'frame':3},{'values':[2,-1,2,0],'frame':0},{'values':[2,-1,2,0],'frame':6},{'values':[],'frame':0},{'values':[9,8,7,6,5,4,3,2,1,0,-1,-2],'frame':66},{'values':[2,1],'frame':2}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的排序机器人\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '总交换次数：3' in practice[0]['actual'] and '总交换次数：0' in practice[4]['actual']
assert '总交换次数：66' in practice[8]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '总交换次数：0' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveLists':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
