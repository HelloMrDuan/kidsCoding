import pathlib,random,itertools,subprocess,json,resource,collections
R=pathlib.Path(__file__).resolve().parent;random.seed(20261226+2)
files=['l01-dfs-maze.cpp','l02-bfs-shortest.cpp','l03-memo.cpp','l04-knapsack.cpp','l05-lis.cpp','l06-level-allocation.cpp','project-exploration.cpp']
cases={name:[] for name in files}
def add(f,s,e):cases[f].append((s,e))
def line(x):return ' '.join(map(str,x))+'\n'
def distances(g):
 n=len(g);m=len(g[0]);d=[[999]*m for _ in range(n)];d[0][0]=0
 # repeated full-edge relaxation independent of queue and DFS order
 for _ in range(n*m):
  for r in range(n):
   for c in range(m):
    if g[r][c]=='#':continue
    for a,b in [(r+1,c),(r-1,c),(r,c+1),(r,c-1)]:
     if 0<=a<n and 0<=b<m and g[a][b]!='#':d[a][b]=min(d[a][b],d[r][c]+1)
 return d
for i in range(60):
 n=random.randint(2,5);m=random.randint(2,5);g=[['#' if random.random()<.3 else '.' for c in range(m)] for r in range(n)];g[0][0]='S';g[-1][-1]='G';d=distances(g);distance=d[-1][-1];body='\n'.join(''.join(r) for r in g)+'\n'
 add(files[0],line([n,m])+body,('可以到达' if distance<999 else '无法到达')+'\n')
 add(files[1],line([n,m])+body,f'最短步数：{distance if distance<999 else -1}\n')
 n1=random.randint(0,30);blocked=sorted(random.sample(range(1,n1+1),random.randint(0,min(n1,6))));ways=[0]*(n1+1);ways[0]=1
 for s in range(1,n1+1):
  if s not in blocked:ways[s]=ways[s-1]+(ways[s-2] if s>=2 else 0)
 add(files[2],line([n1,len(blocked)])+line(blocked),f'方案数：{ways[-1]}\n')
 nn=random.randint(0,8);cap=random.randint(0,18);items=[(random.randint(1,10),random.randint(0,15)) for _ in range(nn)]
 value=max((sum(v for _,v in subset) for k in range(nn+1) for subset in itertools.combinations(items,k) if sum(w for w,_ in subset)<=cap))
 add(files[3],line([nn,cap])+''.join(line(a) for a in items),f'最大价值：{value}\n')
 seq=[random.randint(-6,6) for _ in range(random.randint(0,10))];length=max((k for k in range(len(seq)+1) for sub in itertools.combinations(seq,k) if all(a<b for a,b in zip(sub,sub[1:]))))
 add(files[4],line([len(seq)])+line(seq),f'最长严格上升长度：{length}\n')
 parts=[[(random.randint(0,7),random.randint(0,12)) for _ in range(random.randint(1,3))] for _ in range(random.randint(0,5))]
 score=max(sum(v for _,v in options) for options in itertools.product(*[[(0,0)]+p for p in parts]) if sum(w for w,_ in options)<=cap)
 add(files[5],line([len(parts),cap])+''.join(line([len(p)])+''.join(line(x) for x in p) for p in parts),f'最高关卡得分：{score}\n')
 g[-1][-1]='.';body='\n'.join(''.join(r) for r in g)+'\n';tasks=[(random.randrange(n),random.randrange(m),random.randint(0,20)) for _ in range(random.randint(0,8))]
 opts=[(2*d[r][c]+1,s) for r,c,s in tasks if d[r][c]<999];score=max(sum(v for _,v in sub) for k in range(len(opts)+1) for sub in itertools.combinations(opts,k) if sum(w for w,_ in sub)<=cap)
 add(files[6],line([n,m,cap,len(tasks)])+body+''.join(line(x) for x in tasks),f'可到达任务：{len(opts)}\n最高探索积分：{score}\n')
# Curated edge and negative examples.
for f,e in [(files[0],'可以到达\n'),(files[1],'最短步数：1\n')]:add(f,'1 2\nSG\n',e)
for f,e in [(files[0],'无法到达\n'),(files[1],'最短步数：-1\n')]:add(f,'1 3\nS#G\n',e)
add(files[2],'5 0\n','方案数：8\n');add(files[2],'5 1\n5\n','方案数：0\n')
add(files[3],'1 4\n2 3\n','最大价值：3\n')
add(files[4],'3\n2 2 2\n','最长严格上升长度：1\n')
add(files[5],'1 4\n2\n2 3\n2 4\n','最高关卡得分：4\n')
add(files[6],'1 2 2 1\nS.\n0 1 5\n','可到达任务：1\n最高探索积分：0\n')
for f,b in zip(files,['2 2\nSS\n.G\n','1 2\nS.\n','3 2\n2 2\n','1 2\n0 4\n','-1\n','1 4\n0\n','1 1 2 1\nS\n1 0 3\n']):add(f,b,'输入错误\n')
mutations=[('for(int k=0;k<4;k++)','for(int k=0;k<2;k++)'),('dist[r][c]+1','dist[r][c]+2'),('ways(pos-2)','ways(pos-1)'),('for(int c=cap;c>=w;c--)','for(int c=w;c<=cap;c++)'),('a[j]<a[i]','a[j]<=a[i]'),('old[b-cost]+score','dp[b-cost]+score'),('2*d[r][c]+1','d[r][c]+1')]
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
receipt={'compiler':subprocess.check_output(['/usr/bin/g++','--version'],text=True).splitlines()[0],'scope':'fixed trusted C1-U2 algorithm samples only; no classroom release','counts':dict(collections.Counter(r['sample'] for r in rows)),'negativeCounts':dict(collections.Counter(r['sample'] for r in rows if r['negativeDetected'])),'cases':rows}
(R/'native-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
