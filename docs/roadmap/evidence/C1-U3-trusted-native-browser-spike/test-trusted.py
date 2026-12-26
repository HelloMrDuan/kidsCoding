import pathlib, random, itertools, subprocess, json, resource, collections
R=pathlib.Path(__file__).resolve().parent; random.seed(20261229)
files=['l01-graph.cpp','l02-heap-ranking.cpp','l03-dsu.cpp','l04-tree.cpp','l05-dijkstra.cpp','l06-city-path.cpp','project-network.cpp']
cases={f:[] for f in files}
def line(x):return ' '.join(map(str,x))+'\n'
def add(i,data,expected):cases[files[i]].append((data,expected))
def adjacency(n,edges):
 a=[set() for _ in range(n+1)]
 for u,v in edges:a[u].add(v);a[v].add(u)
 return a
def comps(n,edges):
 a=adjacency(n,edges);groups=[];left=set(range(1,n+1))
 while left:
  q={min(left)};seen=set()
  while q:
   v=q.pop();seen.add(v);q|=a[v]-seen
  groups.append(seen);left-=seen
 return groups
def floyd(n,edges):
 d=[[10**8]*(n+1) for _ in range(n+1)]
 for i in range(1,n+1):d[i][i]=0
 for u,v,w in edges:d[u][v]=d[v][u]=min(d[u][v],w)
 for k in range(1,n+1):
  for i in range(1,n+1):
   for j in range(1,n+1):d[i][j]=min(d[i][j],d[i][k]+d[k][j])
 return d
def weighted(n,maxm,low=0):
 return [(random.randint(1,n),random.randint(1,n),random.randint(low,12)) for _ in range(random.randint(0,maxm))]
def paths(n,edges,s,t):
 a=[[] for _ in range(n+1)]
 for u,v,w in edges:a[u].append((v,w));a[v].append((u,w))
 def visit(u,path,cost):
  if u==t:return [(cost,path)]
  return [r for v,w in a[u] if v not in path for r in visit(v,path+[v],cost+w)]
 return visit(s,[s],0)
for _ in range(55):
 n=random.randint(1,8);edges=[(u,v) for u,v,w in weighted(n,12) if u!=v];a=adjacency(n,edges)
 add(0,line([n,len(edges)])+''.join(line(e) for e in edges),''.join(f'{i}:'+''.join(f' {x}' for x in sorted(a[i]))+'\n' for i in range(1,n+1)))
 vals=[random.randint(-8,15) for _ in range(random.randint(0,25))];k=random.randint(0,len(vals))
 add(1,line([len(vals),k])+line(vals),f'前{k}名：'+''.join(f' {v}' for v in sorted(vals,reverse=True)[:k])+'\n')
 edges=[(u,v) for u,v,w in weighted(n,14)];groups=comps(n,edges);q=random.randint(1,n)
 add(2,line([n,len(edges)])+''.join(line(e) for e in edges)+line([q]),f'社团数：{len(groups)}\n查询成员所在社团人数：{len(next(g for g in groups if q in g))}\n')
 ids=list(range(1,n+1));random.shuffle(ids);c={u:[0,0] for u in ids};free=[(ids[0],0),(ids[0],1)]
 for v in ids[1:]:
  u,s=random.choice(free);free.remove((u,s));c[u][s]=v;free.extend([(v,0),(v,1)])
 # event stack generates independent preorder/inorder/postorder, with explicit action stages
 traversal=[[],[],[]];stack=[(ids[0],0)]
 while stack:
  u,stage=stack.pop()
  if not u:continue
  if stage==0:traversal[0].append(u);stack.extend([(u,1),(c[u][0],0)])
  elif stage==1:traversal[1].append(u);stack.extend([(u,2),(c[u][1],0)])
  else:traversal[2].append(u)
 add(3,line([n])+''.join(line(c[i]) for i in range(1,n+1)),''.join(label+''.join(f' {u}' for u in v)+'\n' for label,v in zip(['前序：','中序：','后序：'],traversal)))
 w=weighted(n,14);s=random.randint(1,n);d=floyd(n,w)
 add(4,line([n,len(w),s])+''.join(line(e) for e in w),'距离：'+''.join(f' {-1 if d[s][v]==10**8 else d[s][v]}' for v in range(1,n+1))+'\n')
 w=weighted(n,10,1);s=random.randint(1,n);t=random.randint(1,n);ps=paths(n,w,s,t)
 if ps:
  cost,path=min(ps);expected=f'最短费用：{cost}\n路线：'+''.join(f' {u}' for u in path)+'\n'
 else:expected='无法到达\n'
 add(5,line([n,len(w),s,t])+''.join(line(e) for e in w),expected)
 w=weighted(n,9);target=len(comps(n,[(u,v) for u,v,_ in w]));k=n-target
 feasible=[sum(x[2] for x in subset) for subset in itertools.combinations(w,k) if len(comps(n,[(u,v) for u,v,_ in subset]))==target]
 add(6,line([n,len(w)])+''.join(line(e) for e in w),f'连通分区：{target}\n最小森林费用：{min(feasible)}\n')
# specific boundary, duplicates and tie; invalid cases for each
add(0,'3 3\n1 2\n2 1\n2 3\n','1: 2\n2: 1 3\n3: 2\n')
add(1,'5 3\n0 4 4 -2 3\n','前3名： 4 4 3\n')
add(2,'4 3\n1 2\n2 1\n2 3\n2\n','社团数：2\n查询成员所在社团人数：3\n')
add(3,'3\n2 3\n0 0\n0 0\n','前序： 1 2 3\n中序： 2 1 3\n后序： 2 3 1\n')
add(4,'3 2 1\n1 2 0\n2 3 4\n','距离： 0 0 4\n')
add(5,'4 4 1 4\n1 2 2\n2 4 2\n1 3 2\n3 4 2\n','最短费用：4\n路线： 1 2 4\n')
add(6,'3 3\n1 2 1\n2 3 2\n1 3 9\n','连通分区：1\n最小森林费用：3\n')
for i,b in enumerate(['2 1\n1 1\n','2 3\n1 2\n','3 1\n1 4\n1\n','2\n2 0\n1 0\n','2 1 1\n1 2 -1\n','2 1 1 2\n1 2 0\n','2 1\n1 2 -1\n']):add(i,b,'输入错误\n')
mutations=[('g[v].insert(u);',''),('std::reverse(ans.begin(),ans.end());',''),('sz[u]+=sz[v]','sz[u]+=1'),('dfs(l[u]);in.push_back(u);','in.push_back(u);dfs(l[u]);'),('d[v]=du+w','d[v]=du+w+1'),('next=std::min(next,v)','next=v'),('std::sort(edges.begin(),edges.end());','std::sort(edges.rbegin(),edges.rend());')]
tmp=R/'build';tmp.mkdir(exist_ok=True)
def limit():
 resource.setrlimit(resource.RLIMIT_CPU,(2,2));resource.setrlimit(resource.RLIMIT_AS,(128*1024*1024,128*1024*1024));resource.setrlimit(resource.RLIMIT_FSIZE,(1048576,1048576))
def compile(p,q):
 c=subprocess.run(['/usr/bin/g++','-std=c++17','-Wall','-Wextra','-Werror','-O0',str(p),'-o',str(q)],capture_output=True,text=True,timeout=20);assert c.returncode==0,c.stderr
def run(exe,stdin):
 p=subprocess.run([str(exe)],input=stdin,text=True,capture_output=True,timeout=3,cwd=tmp,env={'LANG':'C.UTF-8','PATH':'/usr/bin:/bin'},preexec_fn=limit);assert p.returncode==0,(exe,stdin,p.stderr);return p.stdout
rows=[]
for f,(a,b) in zip(files,mutations):
 src=R/f;ref=tmp/(f+'.ref');mut=tmp/(f+'.mutation.cpp');bad=tmp/(f+'.bad')
 compile(src,ref);text=src.read_text();assert a in text;mut.write_text(text.replace(a,b,1));compile(mut,bad)
 for inp,expected in cases[f]:
  actual=run(ref,inp);wrong=run(bad,inp);assert actual==expected,(f,inp,actual,expected)
  rows.append({'sample':f,'stdin':inp,'expected':expected,'actual':actual,'deliberateMutation':wrong,'negativeDetected':wrong!=expected})
 assert any(r['negativeDetected'] for r in rows if r['sample']==f)
 print(f,len(cases[f]),sum(r['negativeDetected'] for r in rows if r['sample']==f),flush=True)
receipt={'compiler':subprocess.check_output(['/usr/bin/g++','--version'],text=True).splitlines()[0],'scope':'fixed trusted C1-U3 algorithm samples only; no classroom release','counts':dict(collections.Counter(r['sample'] for r in rows)),'negativeCounts':dict(collections.Counter(r['sample'] for r in rows if r['negativeDetected'])),'cases':rows}
(R/'native-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
