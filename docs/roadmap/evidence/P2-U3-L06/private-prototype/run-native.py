"""Actual BFS/Dijkstra and independent all-pairs shortest distance."""
import json,subprocess,sys,itertools,math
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
env={};exec(ref.rsplit('\nexperiment(nodes,edges,start,target,mode)',1)[0],env)
checks=0;unweighted=0;graphs=0
nodes=list('ABCD');pairs=list(itertools.combinations(nodes,2))
for flags in itertools.product([0,1,3],repeat=len(pairs)):
 edges=[f'{a}-{b}:{w}' for (a,b),w in zip(pairs,flags) if w]
 graph,roads,error=env['build_graph'](nodes,edges);assert not error;graphs+=1
 before={n:v.copy() for n,v in graph.items()}
 dist={(a,b):0 if a==b else math.inf for a,b in itertools.product(nodes,repeat=2)}
 for a,b,w in roads:dist[a,b]=dist[b,a]=w
 for k in nodes:
  for a in nodes:
   for b in nodes:dist[a,b]=min(dist[a,b],dist[a,k]+dist[k,b])
 for a,b in itertools.product(nodes,repeat=2):
  path,cost,seen=env['dijkstra'](graph,a,b)
  assert (cost is None)==math.isinf(dist[a,b]) and graph==before
  if path:
   assert path[0]==a and path[-1]==b and len(path)==len(set(path))
   assert sum(dict(graph[x])[y] for x,y in zip(path,path[1:]))==cost==dist[a,b]
  else:assert cost is None
  checks+=1
  if 3 not in flags:
   path,cost,seen=env['bfs'](graph,a,b)
   assert (cost is None)==math.isinf(dist[a,b])
   if path:assert len(path)-1==cost==dist[a,b] and all(y in dict(graph[x]) for x,y in zip(path,path[1:]))
   unweighted+=1
student=data['lesson']['practice']['starter'].replace('mode = "bfs"  # TODO: 使用实际选择的算法\n    ','').replace('\nexperiment(nodes,edges,start,target,mode)','\nprint("我的地图向导")\nexperiment(nodes,edges,start,target,mode)')
def make(nodes,edges,start,target,mode):return {'nodes':nodes,'edges':edges,'start':start,'target':target,'mode':mode}
examples=[make(['A','B','C'],['A-C:3','A-B','B-C'],'A','C','dijkstra'),make(['A','B','C'],['A-C:3','A-B','B-C'],'A','C','bfs'),make(['A','B','C','D','E','F'],['A-B','B-C','A-D','D-E','E-C'],'A','C','bfs'),make(['A','B','C'],['A-B:9','A-C:1','C-B:1'],'A','B','dijkstra'),make(['A','B','C'],['A-B'],'A','C','dijkstra'),make(['A'],[],'A','A','dijkstra'),make(['A','B'],['A-B:0'],'A','B','dijkstra'),make(['A','B'],['A-B','B-A'],'A','B','bfs'),make(['A','B'],['A-A'],'A','B','bfs'),make(['A','B'],['A-B'],'A','C','bfs')]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的地图向导\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '路径：[A, B, C]' in practice[0]['actual'] and '总权重：2' in practice[0]['actual']
assert '不能声称BFS最短权重' in practice[1]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '不能声称BFS最短权重' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'graphs',graphs,'weighted',checks,'unweighted',unweighted,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveGraphs':graphs,'dijkstraPairs':checks,'bfsPairs':unweighted,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
