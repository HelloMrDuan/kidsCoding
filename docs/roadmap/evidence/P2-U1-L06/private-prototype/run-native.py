"""Actual standard-library ranking and independent competition-rank oracle."""
import json,subprocess,sys,itertools,collections,statistics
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
env={};exec(ref.rsplit('\nexperiment(names, scores)',1)[0],env)
checks=0
for n in range(6):
 for pairs in itertools.product(list(itertools.product(['A','B'],[0,50,100])),repeat=n):
  original=[(name,score,i+1) for i,(name,score) in enumerate(pairs)];before=original.copy()
  got=env['rank_scores'](original)
  assert original==before and collections.Counter((name,score,tag) for r,name,score,tag in got)==collections.Counter(before)
  # Independent grouping by score and lexicographic names, including duplicate
  # names/score with original tag order. Rank counts strictly higher scores.
  expect=[]
  for score in sorted({x[1] for x in before},reverse=True):
   rank=1+sum(other>score for name,other,tag in before)
   for name in sorted({name for name,v,tag in before if v==score}):
    expect.extend((rank,n,v,tag) for n,v,tag in before if v==score and n==name)
  assert got==expect
  checks+=1
student=data['lesson']['practice']['starter'].replace('top = ranked[:3]  # TODO: 输出前十条记录','top = ranked[:10]').replace('average = "待计算"  # TODO: 输出平均分并处理零记录','average = f"{sum(scores)/len(scores):.2f}" if scores else "无"').replace('\nexperiment(names, scores)','\nprint("我的匿名排行榜")\nexperiment(names, scores)')
examples=[{'names':['Z','Y','X','W','V','U','T','S','R','Q','P','O'],'scores':[100,90,90,85,80,75,70,65,60,55,55,40]},
{'names':['D','B','A','C'],'scores':[100,90,90,80]},{'names':['A','A','B'],'scores':[90,90,90]},{'names':['C','B','A','A'],'scores':[0,0,0,0]},{'names':[],'scores':[]},{'names':['Q'],'scores':[33]},{'names':['A','B'],'scores':[100]},{'names':['A'],'scores':[101]},{'names':['A'],'scores':[-1]},{'names':['B','A','C'],'scores':[100,90,80]}]
practice=[]
for c in examples:
 out=run(student,c)
 assert out=='我的匿名排行榜\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
u=practice[0]['actual']
assert '前十条记录：' in u and len(u.split('前十条记录：')[1].splitlines()[0].split(', '))==10
assert f'平均分：{statistics.mean(examples[0]["scores"]):.2f}' in u
assert '第 2 名 | A | 90 分 | #3' in practice[1]['actual'] and '第 4 名 | C | 80 分 | #4' in practice[1]['actual']
assert '平均分：无' in practice[4]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '平均分：待计算' in unrepaired and len(unrepaired.split('前十条记录：')[1].splitlines()[0].split(', '))==3
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveRecords':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
