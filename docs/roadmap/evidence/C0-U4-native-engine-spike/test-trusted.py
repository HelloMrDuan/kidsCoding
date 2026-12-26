"""Offline native checks of fixed reviewed lesson samples. Not a learner code sandbox."""
import json,subprocess,tempfile,pathlib,os,resource
from collections import Counter
ROOT=pathlib.Path(__file__).resolve().parent
GXX='/usr/bin/g++'
def coins(n):return sum(1 for f in range(n//5+1) for t in range((n-5*f)//2+1))
def bubble_expected(a):return "排序："+" ".join(map(str,sorted(a)))+"\n交换次数："+str(sum(x>y for i,x in enumerate(a) for y in a[i+1:]))+"\n"
cases={
'l01-time.cpp':[(f'{n}\n',f'{n//1440}天 {(n%1440)//60}小时 {n%60}分钟\n') for n in [0,59,60,1439,1440,1501,1000000]]+[('-1\n','输入错误\n')],
'l02-coins.cpp':[(f'{n}\n',f'组合数：{coins(n)}\n') for n in [0,1,2,5,10,23,200]]+[('-1\n','输入错误\n'),('201\n','输入错误\n')],
'l03-bubble.cpp':[(str(len(a))+' '+' '.join(map(str,a))+'\n',bubble_expected(a)) for a in [[3,1,2],[2,2,1],[-3,-1,-2],[1,2,3],[5],[5,4,3,2,1]]]+[('0\n','输入错误\n'),('2 1\n','输入错误\n')],
'l04-frequency.cpp':[(text+'\n',''.join(f'{c}:{text.count(c)}\n' for c in sorted(set(text)-{' '}))+f'不同字符：{len(set(text)-{" "})}\n') for text in ['AbA','aA1 1','', '  ','ZZz9']]+[('虚构\n','输入错误：仅ASCII字母数字与空格\n'),('x'*51+'\n','输入错误\n')],
'l05-multi.cpp':[('3 3 1 2 -1 -3 -2 5 5 5\n','第1组：1 2 3\n第2组：-3 -2 -1\n第3组：5 5 5\n'),('1 7 1 4\n','第1组：1 4 7\n'),('2 1 2 3 1 2\n','第1组：1 2 3\n第2组输入错误\n'),('0\n','输入错误\n'),('1 1001 0 1\n','第1组输入错误\n')],
'l06-challenge.cpp':[(str(len(a))+' '+' '.join(map(str,a))+'\n',f'最小：{min(a)}；最大：{max(a)}；不同数：{len(set(a))}\n') for a in [[3,1,3,2],[-5,-2,-5],[1],[2,2,2],[5,4,3,2,1]]]+[('0\n','输入错误\n'),('2 1\n','输入错误\n')],
'project-challenge.cpp':[
 ('time 1501\n','1天 1小时 1分钟\n'),('coins 5\n',f'组合数：{coins(5)}\n'),('coins 10\n',f'组合数：{coins(10)}\n'),('sort 5 3 1 3 -1 2\n','排序：-1 1 2 3 3\n'),('sort 0\n','输入错误\n'),('unknown 5\n','未知功能\n')]
}
mutations={
'l01-time.cpp':('remaining/60','n/60'),
'l02-coins.cpp':('5*f<=target','5*f<target'),
'l03-bubble.cpp':('a[i]>a[i+1]','a[i]<a[i+1]'),
'l04-frequency.cpp':('++count[ch];',"++count[ch>='A'&&ch<='Z'?ch+32:ch];"),
'l05-multi.cpp':('std::sort(a.begin(),a.end())','std::sort(a.rbegin(),a.rend())'),
'l06-challenge.cpp':('a[i]!=a[i-1]','a[i]==a[i-1]'),
'project-challenge.cpp':('5*f<=n','5*f<n')
}
def limits():
 resource.setrlimit(resource.RLIMIT_CPU,(2,2));resource.setrlimit(resource.RLIMIT_AS,(128*1024*1024,128*1024*1024))
 resource.setrlimit(resource.RLIMIT_FSIZE,(1024*1024,1024*1024));resource.setrlimit(resource.RLIMIT_NOFILE,(32,32))
def compile_file(src,out):
 return subprocess.run([GXX,'-std=c++17','-Wall','-Wextra','-Werror','-O0',str(src),'-o',str(out)],capture_output=True,text=True,timeout=10)
def run(bin,stdin):
 r=subprocess.run([str(bin)],input=stdin,capture_output=True,text=True,timeout=3,cwd=bin.parent,env={'LANG':'C.UTF-8','PATH':'/usr/bin:/bin'},preexec_fn=limits);assert r.returncode==0,r.stderr;return r.stdout
receipt=[]
with tempfile.TemporaryDirectory(prefix='kc-trusted-fixtures-') as td:
 tmp=pathlib.Path(td)
 for name,tests in cases.items():
  src=ROOT/name;bin=tmp/'fixed';c=compile_file(src,bin);assert c.returncode==0,c.stderr
  a,b=mutations[name];text=src.read_text();assert a in text;mut=tmp/'fault.cpp';mut.write_text(text.replace(a,b,1));bad=tmp/'fault';cc=compile_file(mut,bad);assert cc.returncode==0,cc.stderr
  for stdin,expected in tests:
   actual=run(bin,stdin);wrong=run(bad,stdin);assert actual==expected,(name,stdin,actual,expected);receipt.append({'sample':name,'stdin':stdin,'expected':expected,'actual':actual,'deliberateMutation':wrong,'negativeDetected':wrong!=expected})
  assert any(r['sample']==name and r['negativeDetected'] for r in receipt)
 # Real compilation diagnostic for a missing semicolon, not executable.
 src=tmp/'syntax.cpp';src.write_text('#include <iostream>\nint main(){std::cout << "Hello"\nreturn 0;}\n')
 c=compile_file(src,tmp/'syntax');assert c.returncode!=0
 syntax={'exitCode':c.returncode,'diagnostic':c.stderr.replace(str(tmp),'[temporary]')[:1200]}
out={'compiler':subprocess.check_output([GXX,'--version'],text=True).splitlines()[0],'scope':'fixed trusted native samples only; NOT a validated arbitrary learner-code sandbox','cases':receipt,'compileNegative':syntax,'counts':dict(Counter(r['sample'] for r in receipt)),'detectedMutations':dict(Counter(r['sample'] for r in receipt if r['negativeDetected']))}
(ROOT/'native-receipt.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(out['compiler'], 'trusted reference cases',len(receipt),'deliberate wrong cases',sum(r['negativeDetected'] for r in receipt),'syntax error exit',syntax['exitCode'])
