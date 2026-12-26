"""Actual grid graph path solvers; independent positive-weight relaxation."""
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
env={};exec(ref.rsplit('\nexperiment(rows,sr,sc,exits,mode)',1)[0],env)
checks=0;bfs_checks=0;grids=0;multi=0
for h,w,alphabet in [(2,3,[0,1,3]),(3,3,[0,1])]:
 for flags in itertools.product(alphabet,repeat=h*w):
  grid=[list(flags[r*w:(r+1)*w]) for r in range(h)];before=[r.copy() for r in grid];graph=env['graph_of'](grid);grids+=1
  cells=[(r,c) for r in range(h) for c in range(w) if grid[r][c]!=1]
  assert set(graph)==set(cells)
  for start in cells:
   dist={start:0}
   for _ in range(len(cells)):
    old=dist.copy()
    for a,b in itertools.product(cells,repeat=2):
     if a in old and abs(a[0]-b[0])+abs(a[1]-b[1])==1:
      value=grid[b[0]][b[1]] or 1
      dist[b]=min(dist.get(b,999),old[a]+value)
   for goal in cells:
    target={goal}
    path,seen=env['dijkstra'](graph,start,target);other=env['dfs'](graph,start,target);expected=dist.get(goal)
    assert (path is None)==(other is None)==(expected is None)
    pc=env['path_cost'](graph,path,start,target);dc=env['path_cost'](graph,other,start,target)
    assert pc==expected and (dc is None if expected is None else dc>=pc)
    assert grid==before
    checks+=1
    if 3 not in flags:
     b,_=env['bfs'](graph,start,target);assert env['path_cost'](graph,b,start,target)==expected;bfs_checks+=1
   if len(cells)>1:
    goals={cells[0],cells[-1]};path,seen=env['dijkstra'](graph,start,goals)
    expected=min((dist[x] for x in goals if x in dist),default=None)
    assert env['path_cost'](graph,path,start,goals)==expected;multi+=1
student=data['lesson']['practice']['starter'].replace('for goal in exits[:1]:  # TODO: 使用所有出口','for goal in exits:').replace('\nexperiment(rows,sr,sc,exits,mode)','\nprint("我的加权迷宫向导")\nexperiment(rows,sr,sc,exits,mode)')
def make(rows,sr,sc,exits,mode='bfs'):return {'rows':rows,'sr':sr,'sc':sc,'exits':exits,'mode':mode}
examples=[make(['000','000','000'],0,0,['2:2','0:1']),make(['090','000'],0,0,['0:2'],'dijkstra'),make(['090','000'],0,0,['0:2'],'bfs'),make(['000','010','000'],0,0,['2:2']),make(['010'],0,0,['0:2']),make(['0'],0,0,['0:0']),make(['00'],0,0,['--1:0']),make(['00','0'],0,0,['0:1']),make(['1'],0,0,['0:0']),make(['00000','01110','03000','01110','00000'],0,0,['4:4','0:3'],'dijkstra')]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的加权迷宫向导\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '步数：4，总进入代价：4' in practice[1]['actual']
assert '请使用 dijkstra' in practice[2]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '步数：4' in unrepaired and '步数：1' in practice[0]['actual']
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'grids',grids,'Dijkstra vs independent',checks,'BFS',bfs_checks,'multi-exit',multi,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveGrids':grids,'dijkstraChecks':checks,'bfsChecks':bfs_checks,'multiExitChecks':multi,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
