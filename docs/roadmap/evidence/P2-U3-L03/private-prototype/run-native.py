"""Actual bounded DFS and independent BFS reachability / path validity."""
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
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
assert any('探索预算停止' in x['wrongStarter'] for x in rows if x['gate']==1)
env={};exec(ref.rsplit('\nexperiment(rows,sr,sc,gr,gc)',1)[0],env)
def reachable(grid,start,goal):
 q=collections.deque([start]);seen={start}
 while q:
  r,c=q.popleft()
  if (r,c)==goal:return True
  for y,x in [(r+1,c),(r,c+1),(r-1,c),(r,c-1)]:
   if 0<=y<len(grid) and 0<=x<len(grid[0]) and not grid[y][x] and (y,x) not in seen:
    seen.add((y,x));q.append((y,x))
 return False
checks=0;grids=0
for h,w in itertools.product(range(1,4),repeat=2):
 for flags in itertools.product([0,1],repeat=h*w):
  grid=[list(flags[r*w:(r+1)*w]) for r in range(h)];before=[r.copy() for r in grid];grids+=1
  cells=[(r,c) for r in range(h) for c in range(w) if grid[r][c]==0]
  for start,goal in itertools.product(cells,repeat=2):
   path,explored=env['solve'](grid,start,goal)
   assert (path is not None)==reachable(grid,start,goal) and grid==before
   assert len(explored)==len({tuple(x) for x in explored})<=len(cells)
   if path is not None:
    assert tuple(path[0])==start and tuple(path[-1])==goal
    assert len(path)==len({tuple(x) for x in path})
    assert all(tuple(x) in cells and x in explored for x in path)
    assert all(abs(a[0]-b[0])+abs(a[1]-b[1])==1 for a,b in zip(path,path[1:]))
   checks+=1
student=data['lesson']['practice']['starter'].replace('steps=0  # TODO: 根据实际探索记录统计步数','steps=len(explored)').replace('\nexperiment(rows,sr,sc,gr,gc)','\nprint("我的机器人回溯实验")\nexperiment(rows,sr,sc,gr,gc)')
def make(rows,sr,sc,gr,gc):return {'rows':rows,'sr':sr,'sc':sc,'gr':gr,'gc':gc}
examples=[make(['000','010','000'],0,0,2,2),make(['001','001','110'],0,0,2,2),make(['0'],0,0,0,0),make(['00','00'],1,1,0,0),make(['00000','01110','00000','01110','00000'],0,0,4,4),make(['010'],0,0,0,2),make(['10','00'],0,0,1,1),make(['00','0'],0,0,0,1),make(['00'],0,0,2,0),make(['000','000','000'],0,0,0,2)]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的机器人回溯实验\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '路径：None' in practice[1]['actual'] and '探索步数：1' in practice[2]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '探索步数：0' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'grids',grids,'BFS/path checks',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveGrids':grids,'bfsPathChecks':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
