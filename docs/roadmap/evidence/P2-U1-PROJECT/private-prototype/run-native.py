"""Execute real fixed project source and independently check two sorted views."""
import json,subprocess,sys,itertools,collections,math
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
env={};exec(ref.rsplit('\nexperiment(names, scores, target, limit)',1)[0],env)
checks=0;searches=0;binary_more=0
for n in range(6):
 for pairs in itertools.product(list(itertools.product(['A','B'],[0,50,100])),repeat=n):
  original=[(name,score,i+1) for i,(name,score) in enumerate(pairs)];before=original.copy()
  ranking=env['rank_scores'](original);index=env['name_index'](original)
  assert original==before and collections.Counter((name,score,tag) for r,name,score,tag in ranking)==collections.Counter(index)==collections.Counter(before)
  expected=[]
  for score in sorted({x[1] for x in before},reverse=True):
   rank=1+sum(other>score for name,other,tag in before)
   for name in sorted({name for name,v,tag in before if v==score}):
    expected.extend((rank,n,v,tag) for n,v,tag in before if v==score and n==name)
  assert ranking==expected
  assert index==sorted(before,key=lambda r:r[0])
  for target in ('A','B','C',''):
   expected_idx=next((i for i,r in enumerate(index) if r[0]==target),-1)
   a,ap=env['linear_first'](index,target);b,bp=env['binary_first'](index,target)
   assert a==b==expected_idx
   assert ap==(len(index) if a<0 else a+1) and 0<=bp<=(math.floor(math.log2(len(index)))+1 if index else 0)
   if bp>ap:binary_more+=1
   searches+=1
  checks+=1
assert binary_more>0
student=data['lesson']['practice']['starter'].replace('top = ranked[:3]  # TODO: 使用孩子输入的展示条数','top = ranked[:limit]').replace('\nexperiment(names, scores, target, limit)','\nprint("我的匿名查询与排名工具")\nexperiment(names, scores, target, limit)')
examples=[{'names':['D','B','A','B','C'],'scores':[100,90,90,70,80],'target':'B','limit':5},
{'names':['Z','Y','X','W','V','U','T','S','R','Q','P','O'],'scores':[100,90,90,85,80,75,70,65,60,55,55,40],'target':'Q','limit':10},
{'names':['B','A','B'],'scores':[90,90,90],'target':'B','limit':2},
{'names':['C','B','A','A'],'scores':[0,0,0,0],'target':'A','limit':4},
{'names':[],'scores':[],'target':'Q','limit':10},
{'names':['Q'],'scores':[33],'target':'X','limit':1},
{'names':['A','B'],'scores':[100],'target':'B','limit':2},
{'names':['A'],'scores':[101],'target':'A','limit':5},
{'names':['A'],'scores':[4],'target':'A','limit':0},
{'names':['B','A','C'],'scores':[100,90,80],'target':'A','limit':12}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的匿名查询与排名工具\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '第一条匹配：B 90 分 | #2' in practice[0]['actual']
assert '索引 -1' in practice[4]['actual'] and '不存在' in practice[4]['actual']
assert len(practice[1]['actual'].split('展示记录：')[1].splitlines()[0].split(', '))==10
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert len(unrepaired.split('展示记录：')[1].splitlines()[0].split(', '))==3
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'searches',searches,'binary more probes',binary_more,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveRecords':checks,'searches':searches,'binaryMoreProbes':binary_more,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
