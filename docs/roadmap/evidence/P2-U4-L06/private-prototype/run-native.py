"""Real Kahn queue and serial scheduling vs independent permutation oracle."""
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
env={};exec(ref.rsplit('\nexperiment(tasks,edges,durations)',1)[0],env)
graphs=cyclic=acyclic=0
for n in range(5):
 tasks=list('ABCD'[:n]);edges=list(itertools.permutations(tasks,2));perms=list(itertools.permutations(tasks));durations={t:i+1 for i,t in enumerate(tasks)}
 for bit in range(1<<len(edges)):
  deps=[pair for i,pair in enumerate(edges) if bit&(1<<i)]
  admissible=[order for order in perms if all(order.index(a)<order.index(b) for a,b in deps)]
  order,blocked=env['topo'](tasks,deps)
  graphs+=1
  if not admissible:
   assert order is None and blocked;cyclic+=1
  else:
   assert tuple(order) in admissible and not blocked
   intervals,total=env['schedule'](order,durations)
   assert total==sum(durations.values()) and len(intervals)==n
   by={t:(a,b) for t,a,b in intervals}
   assert all(b-a==durations[t] for t,a,b in intervals)
   assert all(intervals[i][2]==intervals[i+1][1] for i in range(n-1))
   assert all(by[a][1]<=by[b][0] for a,b in deps)
   acyclic+=1
assert env['topo'](['A'],[('A','A')])==(None,['A'])
def make(tasks,edges,durations): return {'tasks':tasks,'edges':edges,'durations':durations}
examples=[
make(list('ABCDEF'),['A>D','B>D','D>E','C>F'],[2,3,1,4,2,1]),
make(list('ABCDEF'),['A>D','B>D','D>E','C>F','A>C'],[4,3,1,4,2,1]),
make(list('ABC'),[],[2,3,4]),
make([],[],[]),
make(list('ABC'),['A>B','B>A'],[1,2,3]),
make(['A'],['A>A'],[1]),
make(list('AB'),['A>Z'],[1,2]),
make(list('AB'),['A>B','A>B'],[1,2]),
make(list('AB'),['A>B'],[0,2]),
make(list('AB'),['A>B'],[1])]
student=data['lesson']['practice']['starter'].replace('finish=time+1  # TODO: 使用该任务实际工期','finish=time+durations[task]').replace('\nexperiment(tasks,edges,durations)','\nprint("我的活动日程")\nexperiment(tasks,edges,durations)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的活动日程\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '总工期：6' in unrepaired and '总工期：13' in practice[0]['actual']
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'graphs',graphs,'cyclic',cyclic,'acyclic',acyclic,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveGraphs':graphs,'cyclic':cyclic,'acyclic':acyclic,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
