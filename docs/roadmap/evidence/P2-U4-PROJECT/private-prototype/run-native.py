"""Actual CSV, Kahn queue and resource-aware schedule vs independent constraints."""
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
env={};exec(ref.rsplit('\nexperiment(text,parallel)',1)[0],env)
graphs=schedules=cyclic=0
for n in range(1,5):
 ids=list('ABCD'[:n]);potential=list(itertools.permutations(ids,2));perms=list(itertools.permutations(ids))
 for mask in range(1<<len(potential)):
  pairs=[p for i,p in enumerate(potential) if mask&(1<<i)]
  ps={t:[a for a,b in pairs if b==t] for t in ids}
  admissible=[o for o in perms if all(o.index(a)<o.index(b) for a,b in pairs)]
  base={t:(i+1,'X',ps[t]) for i,t in enumerate(ids)}
  order=env['topo'](base);graphs+=1
  if not admissible:assert order is None;cyclic+=1;continue
  assert tuple(order) in admissible
  for rs in itertools.product('XY',repeat=n):
   tasks={t:(i+1,rs[i],ps[t]) for i,t in enumerate(ids)}
   for parallel in (0,1):
    schedule=env['schedule'](tasks,order,parallel)
    assert env['verify'](tasks,schedule,parallel)
    assert len(schedule)==n and set(t for t,_,_,_ in schedule)==set(ids)
    intervals={t:(room,a,b) for t,room,a,b in schedule}
    for t,(r,a,b) in intervals.items():
     d,room,parents=tasks[t];assert r==(room if parallel else 'X') and b-a==d and a>=0
     assert all(intervals[x][2]<=a for x in parents)
    for t,u in itertools.combinations(ids,2):
     r,a,b=intervals[t];s,x,y=intervals[u]
     assert r!=s or b<=x or y<=a
    # Independent occupancy grid and predecessor latest end prove the actual earliest
    # start respecting fixed queue order (not global optimum).
    occupied={'X':set(),'Y':set()}
    for t,r,a,b in schedule:
     d,_,parents=tasks[t];lower=max((intervals[x][2] for x in parents),default=0)
     earliest=lower
     if occupied[r]:earliest=max(earliest,max(occupied[r])+1)
     assert a==earliest
     assert not (set(range(a,b))&occupied[r]);occupied[r].update(range(a,b))
    total=max(b for _,_,_,b in schedule);serial=sum(d for d,_,_ in tasks.values())
    assert total<=serial and (parallel or total==serial);schedules+=1
assert env['read_tasks']('id,duration,room,deps|A,1,X,|B,2,Y,A')[0]['B']==(2,'Y',['A'])
assert env['read_tasks']('id,duration,room,deps|"A",1,X,')[0]['A']==(1,'X',[])
assert not env['verify']({'A':(2,'X',[]),'B':(2,'X',[])},[('A','X',0,2),('B','X',0,2)],1)
head='id,duration,room,deps'
demo=['A,2,X,','B,3,Y,','C,1,Y,','D,4,X,A+B','E,2,Y,D','F,1,X,C']
def make(rows,parallel=1):return {'text':'|'.join([head,*rows]),'parallel':parallel}
examples=[make(demo),make(demo,0),make(['A,3,X,','B,7,Y,','C,2,X,B']),make([]),make(['A,1,X,A']),make(['A,1,X,B','B,1,Y,A']),make(['A,9,X,']),make(['A,0,Y,']),make(['A,1,X,Z']),make(['A,1,X,','B,2,Y,A+A'])]
student=data['lesson']['practice']['starter'].replace('room="X"  # TODO: 使用双房间选择','room=r if parallel else "X"').replace('\nexperiment(text,parallel)','\nprint("我的双房间日程")\nexperiment(text,parallel)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的双房间日程\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '实际总工期：13' in practice[1]['actual'] and '节省：0' in practice[1]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '日程校验失败' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'graphs',graphs,'cyclic',cyclic,'resource schedules',schedules,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'graphs':graphs,'cyclic':cyclic,'resourceSchedules':schedules,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
