"""Actual BFS/DFS plus independent shortest distance via relaxation."""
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
env={};exec(ref.rsplit('\nexperiment(rows,sr,sc,exits)',1)[0],env)
checks=0;grids=0;multi=0
def valid(path,start,goals,cells):
 assert tuple(path[0])==start and tuple(path[-1]) in goals
 assert len(path)==len({tuple(p) for p in path})
 assert all(tuple(p) in cells for p in path)
 assert all(abs(a[0]-b[0])+abs(a[1]-b[1])==1 for a,b in zip(path,path[1:]))
for h,w in itertools.product(range(1,4),repeat=2):
 for flags in itertools.product([0,1],repeat=h*w):
  grid=[list(flags[r*w:(r+1)*w]) for r in range(h)];before=[r.copy() for r in grid];grids+=1
  cells=[(r,c) for r in range(h) for c in range(w) if grid[r][c]==0]
  for start in cells:
   dist={start:0}
   for _ in range(len(cells)):
    old=dist.copy()
    for a,b in itertools.product(cells,repeat=2):
     if a in old and abs(a[0]-b[0])+abs(a[1]-b[1])==1:
      dist[b]=min(dist.get(b,999),old[a]+1)
   for goal in cells:
    goals={goal}
    path, explored=env['bfs'](grid,start,goals);other=env['dfs'](grid,start,goals)
    expected=dist.get(goal)
    assert (path is None)==(other is None)==(expected is None) and grid==before
    assert len(explored)==len({tuple(x) for x in explored})
    if path:
     valid(path,start,goals,cells);valid(other,start,goals,cells)
     assert len(path)-1==expected<=len(other)-1
    checks+=1
   if len(cells)>=2:
    goals={cells[0],cells[-1]}
    path,explored=env['bfs'](grid,start,goals)
    dm=min((dist[g] for g in goals if g in dist),default=None)
    assert (path is None)==(dm is None)
    if path:valid(path,start,goals,cells);assert len(path)-1==dm
    multi+=1
student=data['lesson']['practice']['starter'].replace('for goal in exits[:1]:  # TODO: 比较所有有效出口','for goal in exits:').replace('\nexperiment(rows,sr,sc,exits)','\nprint("我的最近出口实验")\nexperiment(rows,sr,sc,exits)')
def make(rows,sr,sc,exits):return {'rows':rows,'sr':sr,'sc':sc,'exits':exits}
examples=[make(['000','000','000'],0,0,['2:2','0:1']),make(['000','010','000'],0,0,['0:2']),make(['000','000'],0,0,['1:2']),make(['010'],0,0,['0:2']),make(['0'],0,0,['0:0']),make(['00000','01110','00000','01110','00000'],0,0,['4:4','0:3']),make(['00'],0,0,['1:1']),make(['00'],0,0,['--1:0']),make(['00'],0,0,[]),make(['0'],1,0,['0:0'])]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的最近出口实验\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert 'BFS步数：4' in unrepaired and 'BFS步数：1' in practice[0]['actual']
assert any('BFS不长于DFS：否' in x['wrongStarter'] for x in rows if x['gate']==1) or any(x['negativeDetected'] for x in rows if x['gate']==1)
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'grids',grids,'shortest checks',checks,'multi exit',multi,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveGrids':grids,'shortestChecks':checks,'multiExitChecks':multi,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
