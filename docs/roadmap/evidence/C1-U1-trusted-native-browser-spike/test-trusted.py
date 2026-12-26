import pathlib,random,itertools,subprocess,json,hashlib,os,resource,collections
R=pathlib.Path(__file__).resolve().parent
random.seed(20261226)
files=['l01-complexity.cpp','l02-binary-answer.cpp','l03-prefix.cpp','l04-difference.cpp','l05-two-pointers.cpp','l06-range-challenge.cpp','project-interval-plan.cpp']
cases={name:[] for name in files}
def add(file,inp,expected):
 cases[file].append((inp,expected))
def line(vals):return ' '.join(map(str,vals))+'\n'
for i in range(75):
 n=random.randrange(0,30);a=sorted(random.choices(range(-5,6),k=n));target=random.randrange(-7,8)
 idx=a.index(target) if target in a else -1;linear=idx+1 if idx>=0 else n
 lo,hi,depth=0,n,0
 while lo<hi:
  mid=(lo+hi)//2;depth+=1
  if a[mid]<target:lo=mid+1
  else:hi=mid
 add(files[0],line([n,target])+line(a),f'位置：{idx}\n顺序比较：{linear}\n二分区间比较：{depth}\n')
 add(files[4],line([n,target])+line(a),('存在配对' if any(x+y==target for x,y in itertools.combinations(a,2)) else '没有配对')+'\n')
 n=random.randint(1,8);k=random.randint(1,n);a=[random.randint(0,20) for _ in range(n)]
 # exhaustive independent ordered cut enumeration, exact k nonempty segments equivalent to <=k on nonnegative inputs
 answer=min(max(sum(a[u:v]) for u,v in zip((0,)+cuts,cuts+(n,))) for cuts in itertools.combinations(range(1,n),k-1))
 add(files[1],line([n,k])+line(a),f'最小最大负载：{answer}\n')
 n=random.randint(1,20);a=[random.randrange(-30,31) for _ in range(n)];q=random.randint(0,8);queries=[sorted(random.choices(range(1,n+1),k=2)) for _ in range(q)]
 add(files[2],line([n,q])+line(a)+''.join(line(r) for r in queries),''.join(f'{sum(a[l-1:r])}\n' for l,r in queries))
 m=random.randint(0,8);updates=[(*sorted(random.choices(range(1,n+1),k=2)),random.randrange(-10,11)) for _ in range(m)]
 b=a[:]
 for l,r,x in updates:
  for j in range(l-1,r):b[j]+=x
 add(files[3],line([n,m])+line(a)+''.join(line(u) for u in updates),line(b))
 add(files[5],line([n,m,q])+line(a)+''.join(line(u) for u in updates)+''.join(line(r) for r in queries),''.join(f'{sum(b[l-1:r])}\n' for l,r in queries))
 budget=random.randrange(0,20);z=[0]*n;nonneg=[(l,r,abs(x)) for l,r,x in updates]
 for l,r,x in nonneg:
  for j in range(l-1,r):z[j]+=x
 peak=max(z);day=z.index(peak)+1
 add(files[6],line([n,m,budget])+''.join(line(u) for u in nonneg),f'总资源：{sum(z)}\n峰值日：{day}；峰值：{peak}\n超预算天数：{sum(x>budget for x in z)}\n')
# Intentional boundary fixtures besides seeded random tests.
add(files[0],"1 5\n5\n","位置：0\n顺序比较：1\n二分区间比较：1\n")
add(files[1],"4 2\n7 2 5 10\n","最小最大负载：14\n")
add(files[2],"3 3\n1 -2 4\n1 1\n1 3\n3 3\n","1\n3\n4\n")
add(files[3],"3 1\n0 0 0\n1 3 2\n","2 2 2\n")
add(files[4],"1 10\n5\n","没有配对\n")
add(files[4],"2 10\n5 5\n","存在配对\n")
add(files[4],"3 8\n1 4 9\n","没有配对\n")
add(files[5],"3 1 2\n0 1 2\n1 3 5\n1 3\n3 3\n","18\n7\n")
add(files[6],"3 1 2\n1 3 2\n","总资源：6\n峰值日：1；峰值：2\n超预算天数：0\n")
bad=['-1 0\n','3 0\n','2 1\n1 2\n2 1\n','2 1\n1 2\n0 2 1\n','2 0\n2 1\n','2 1 1\n1 2\n1 3 1\n1 2\n','2 1 3\n2 1 2\n']
for f,x in zip(files,bad):add(f,x,'输入错误\n')
mutations=[
 ('a[mid]<x','a[mid]<=x'),
 ('groups<=k','groups<k'),
 ('prefix[r]-prefix[l-1]','prefix[r]-prefix[l]'),
 ('d[r+1]-=delta','d[r]-=delta'),
 ('while(l<r)','while(l<=r)'),
 ('d[r+1]-=add','d[r]-=add'),
 ('used>budget','used>=budget'),
]
out=[];tmp=R/'build';tmp.mkdir(exist_ok=True)
def limit():
 resource.setrlimit(resource.RLIMIT_CPU,(2,2));resource.setrlimit(resource.RLIMIT_AS,(128*1024*1024,128*1024*1024));resource.setrlimit(resource.RLIMIT_FSIZE,(1048576,1048576))
def compile(src,dest):
 c=subprocess.run(['/usr/bin/g++','-std=c++17','-Wall','-Wextra','-Werror','-O0',str(src),'-o',str(dest)],capture_output=True,text=True,timeout=20); assert c.returncode==0,c.stderr
def run(exe,stdin):
 p=subprocess.run([str(exe)],input=stdin,text=True,capture_output=True,timeout=3,cwd=tmp,env={'LANG':'C.UTF-8','PATH':'/usr/bin:/bin'},preexec_fn=limit)
 assert p.returncode==0,(exe,stdin,p.stderr)
 return p.stdout
for f,(a,b) in zip(files,mutations):
 src=R/f;ref=tmp/(f+'.ref');mut=tmp/(f+'.mutation.cpp');wrong=tmp/(f+'.bad');compile(src,ref);s=src.read_text();assert a in s;mut.write_text(s.replace(a,b,1));compile(mut,wrong)
 for inp,expected in cases[f]:
  actual=run(ref,inp);bad=run(wrong,inp);assert actual==expected,(f,inp,actual,expected)
  out.append({'sample':f,'stdin':inp,'expected':expected,'actual':actual,'deliberateMutation':bad,'negativeDetected':bad!=expected})
 assert any(x['negativeDetected'] for x in out if x['sample']==f),f
 print(f,len(cases[f]),sum(x['negativeDetected'] for x in out if x['sample']==f),flush=True)
receipt={'compiler':subprocess.check_output(['/usr/bin/g++','--version'],text=True).splitlines()[0],'scope':'fixed original trusted C1-U1 sample algorithms only, no classroom release','counts':dict(collections.Counter(r['sample'] for r in out)),'negativeCounts':dict(collections.Counter(r['sample'] for r in out if r['negativeDetected'])),'cases':out}
(R/'native-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
