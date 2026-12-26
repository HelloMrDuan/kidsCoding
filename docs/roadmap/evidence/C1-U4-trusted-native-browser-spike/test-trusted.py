import pathlib,random,itertools,subprocess,json,resource,collections,functools
R=pathlib.Path(__file__).resolve().parent;random.seed(20261230)
files=['l01-model.cpp','l02-random-tester.cpp','l03-boundaries.cpp','l04-rolling.cpp','l05-retrospective.cpp','l06-defense.cpp','project-validation.cpp']
cases={f:[] for f in files}
def add(i,data,expected):cases[files[i]].append((data,expected))
def line(x):return ' '.join(map(str,x))+'\n'
def random_ref(seed,count):
 state=seed;checksum=0
 def next32():
  nonlocal state
  state=(state^(state<<13)) & 0xffffffff
  state=(state^(state>>17)) & 0xffffffff
  state=(state^(state<<5)) & 0xffffffff
  return state
 for _ in range(count):
  n=1+next32()%10;a=[next32()%21-10 for _ in range(n)];l=next32()%n;r=l+next32()%(n-l)
  checksum+=sum(a[l:r+1])
 return checksum
for _ in range(55):
 a=[(s,s+random.randint(1,8)) for s in [random.randint(0,22) for _ in range(random.randint(0,9))]]
 best=max(k for k in range(len(a)+1) for sub in itertools.combinations(a,k) if all(e1<=s2 or e2<=s1 for (s1,e1),(s2,e2) in itertools.combinations(sub,2)))
 add(0,line([len(a)])+''.join(line(x) for x in a),f'最多活动数：{best}\n')
 seed=random.randrange(1,2**32);q=random.randint(1,25)
 add(1,line([seed,q]),f'一致用例：{q}/{q}\n参考校验和：{random_ref(seed,q)}\n')
 lo=random.randrange(-8,7);hi=random.randrange(lo,10);a=[random.randint(-10,12) for _ in range(random.randint(1,20))]
 if random.random()<0.4:a.extend([lo-1,lo,hi,hi+1])
 a0=sum(x<lo for x in a);a2=sum(x>hi for x in a);cover={lo-1,lo,hi,hi+1}<=set(a)
 add(2,line([lo,hi,len(a)])+line(a),f'低于：{a0} 区间内：{len(a)-a0-a2} 高于：{a2}\n边界覆盖：{"完整" if cover else "不足"}\n')
 n=random.randint(1,7);m=random.randint(1,7);g=[''.join('#' if random.random()<.25 else '.' for _ in range(m)) for _ in range(n)]
 @functools.lru_cache(None)
 def ways(r,c):
  if r>=n or c>=m or g[r][c]=='#':return 0
  if r==n-1 and c==m-1:return 1
  return ways(r+1,c)+ways(r,c+1)
 add(3,line([n,m])+'\n'.join(g)+'\n',f'路径数：{ways(0,0)}\n滚动数组槽位：{m}\n')
 events=[(random.choice(['AC','WA','TLE']),random.randint(0,90)) for _ in range(random.randint(0,20))];c=collections.Counter(s for s,_ in events)
 add(4,line([len(events)])+''.join(line(x) for x in events),f'模拟提交：{len(events)}\n通过：{c["AC"]} 答案错误：{c["WA"]} 超时：{c["TLE"]}\n累计练习分钟：{sum(t for _,t in events)}\n')
 cap=random.randint(1,20);a=[random.randint(1,cap) for _ in range(random.randint(1,10))];n=len(a)
 best=min(k+1 for k in range(n) for cuts in itertools.combinations(range(1,n),k) if all(sum(a[l:r])<=cap for l,r in zip((0,)+cuts,cuts+(n,))))
 add(5,line([n,cap])+line(a),f'最少连续组数：{best}\n小样例枚举：{best}\n结果一致：是\n')
 a=[random.randint(-8,10) for _ in range(random.randint(0,14))];targets=[random.randint(-15,18) for _ in range(random.randint(0,20))];sums={x+y for x,y in itertools.combinations(a,2)}
 add(6,line([len(a),len(targets)])+line(a)+line(targets),f'存在配对：{sum(t in sums for t in targets)}\n独立核验：{len(targets)}/{len(targets)}\n')
add(0,'2\n0 1\n1 2\n','最多活动数：2\n')
add(1,'4294967295 7\n',f'一致用例：7/7\n参考校验和：{random_ref(4294967295,7)}\n')
add(2,'3 3 4\n2 3 3 4\n','低于：1 区间内：2 高于：1\n边界覆盖：完整\n')
add(3,'2 2\n.#\n..\n','路径数：1\n滚动数组槽位：2\n')
add(4,'3\nAC 1\nWA 2\nTLE 3\n','模拟提交：3\n通过：1 答案错误：1 超时：1\n累计练习分钟：6\n')
add(5,'3 5\n2 3 5\n','最少连续组数：2\n小样例枚举：2\n结果一致：是\n')
add(6,'1 1\n5\n10\n','存在配对：0\n独立核验：1/1\n')
for i,b in enumerate(['1\n3 3\n','0 5\n','1 0 1\n0\n','1 1\nX\n','1\nXX 2\n','1 3\n4\n','2 1\n1 2\n20001\n']):add(i,b,'输入错误\n')
mutations=[('if(s>=last)','if(s>last)'),('pre[r+1]-pre[l]','pre[r]-pre[l]'),('else if(x<=hi)','else if(x<hi)'),("if(g[i][j]=='#')dp[j]=0;","if(g[i][j]=='#')continue;"),('total+=mins','total+=1'),('if(sum+x>cap)','if(sum+x>=cap)'),('while(l<r)','while(l<=r)')]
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
receipt={'compiler':subprocess.check_output(['/usr/bin/g++','--version'],text=True).splitlines()[0],'scope':'fixed trusted C1-U4 algorithm samples only; no classroom release','counts':dict(collections.Counter(r['sample'] for r in rows)),'negativeCounts':dict(collections.Counter(r['sample'] for r in rows if r['negativeDetected'])),'cases':rows}
(R/'native-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
