"""Actual set and list contract plus independent frequency/order checks."""
import json,subprocess,sys,itertools,collections,os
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
env={};exec(ref.rsplit('\nexperiment(items)',1)[0],env)
checks=0
for n in range(7):
 for values in itertools.product(['A','B','a','C'],repeat=n):
  original=list(values);before=original.copy()
  unique=env['unique_names'](original);counts=env['count_names'](original)
  independent=sorted(collections.Counter(values))
  assert original==before and type(unique) is list and unique==independent and counts==dict(collections.Counter(values))
  assert sum(counts.values())==len(values) and len(unique)==len(counts)
  checks+=1
# Separate real independent processes with seed control. -I would ignore seed;
# -S is enough to keep this fixed standard-library demonstration isolated.
seed_rows=[]
fixed=['A','B','C','Z','a','apple','book','room']
code='import json; print(json.dumps(list(set('+repr(fixed)+')))); print(json.dumps(sorted(set('+repr(fixed)+'))))'
for seed in range(10):
 proc=subprocess.run([sys.executable,'-S','-c',code],env={**os.environ,'PYTHONHASHSEED':str(seed)},capture_output=True,text=True,timeout=3,check=True)
 raw,ordered=[json.loads(l) for l in proc.stdout.splitlines()]
 assert sorted(raw)==ordered==sorted(fixed)
 seed_rows.append({'seed':seed,'rawSetTraversal':raw,'sorted':ordered})
assert len({tuple(r['rawSetTraversal']) for r in seed_rows})>1
student=data['lesson']['practice']['starter'].replace('counts[item] = 1  # TODO: 在原次数上累加','counts[item] = counts.get(item, 0) + 1').replace('\nexperiment(items)','\nprint("我的匿名社团统计")\nexperiment(items)')
examples=[['A','B','A'],['B','A','A'],['A','A','A'],['a','A','a'],['C','B','C','A'],[],['单项'],['项目甲','项目乙','项目甲'],[str(i) for i in range(12)],['A','B','C','D','A','B','A','D','D','D','C','B']]
practice=[]
for items in examples:
 c={'items':items};out=run(student,c);assert out=='我的匿名社团统计\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],{'items':examples[0]});assert 'A=1' in unrepaired and '频数之和：2' in unrepaired
assert 'A=2' in practice[0]['actual'] and '频数之和：3' in practice[0]['actual']
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'actual distinct hash orders',len({tuple(r['rawSetTraversal']) for r in seed_rows}),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveLists':checks,'seedRows':seed_rows,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
