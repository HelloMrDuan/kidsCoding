"""Actual sort and assertion suite vs independent sorted/permutation oracle."""
import json,subprocess,sys,itertools,collections,random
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
env={};exec(ref.rsplit('\nexperiment(values,seed,extra)',1)[0],env)
checks=0;one_fails=0;dup_fails=0
for n in range(7):
 for values in itertools.product([-2,0,3],repeat=n):
  v=list(values);before=v.copy();cases=[('only',v)]
  actual=env['sort_values'](v)
  assert actual==sorted(v) and collections.Counter(actual)==collections.Counter(before) and v==before
  assert env['run_suite'](env['sort_values'],cases)==(1,[])
  a=env['one_pass'](v);b=env['lose_duplicates'](v)
  fa=a!=sorted(v);fb=b!=sorted(v)
  assert env['run_suite'](env['one_pass'],cases)==(1,['only'] if fa else [])
  assert env['run_suite'](env['lose_duplicates'],cases)==(1,['only'] if fb else [])
  one_fails+=fa;dup_fails+=fb;checks+=1
for seed in range(-10,11):
 cases1=env['build_cases']([2,1,2],seed,1);cases2=env['build_cases']([2,1,2],seed,1)
 assert cases1==cases2 and len(cases1)==13
 assert env['run_suite'](env['sort_values'],cases1)==(13,[])
student=data['lesson']['practice']['starter'].replace('if False:  # TODO: 启用固定种子随机用例','if extra:').replace('\nexperiment(values,seed,extra)','\nprint("我的排序测试报告")\nexperiment(values,seed,extra)')
examples=[{'values':[3,2,3,1],'seed':42,'extra':1},{'values':[3,2,3,1],'seed':42,'extra':1},{'values':[3,2,3,1],'seed':7,'extra':1},{'values':[],'seed':42,'extra':0},{'values':[5],'seed':42,'extra':0},{'values':[3,3,3],'seed':42,'extra':1},{'values':[-3,-1,-2],'seed':-2,'extra':1},{'values':list(range(12,0,-1)),'seed':17,'extra':1},{'values':[1,2],'seed':0,'extra':2},{'values':[1,2,3],'seed':42,'extra':0}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的排序测试报告\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert practice[0]['actual']==practice[1]['actual'] and '实际随机用例数：8' in practice[0]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '实际随机用例数：0' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'onepass failures',one_fails,'dedup failures',dup_fails,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveLists':checks,'onePassFails':one_fails,'dedupFails':dup_fails,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
