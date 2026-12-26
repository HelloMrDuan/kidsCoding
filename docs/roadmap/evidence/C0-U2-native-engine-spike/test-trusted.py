"""Offline native checks of fixed reviewed lesson samples. Not a learner code sandbox."""
import json,subprocess,tempfile,pathlib,os,resource
from collections import Counter
ROOT=pathlib.Path(__file__).resolve().parent
GXX='/usr/bin/g++'
cases={
'l01-grade.cpp':[(f'{n}\n',grade+'\n') for n,grade in [(100,'A'),(90,'A'),(89,'B'),(80,'B'),(79,'C'),(70,'C'),(60,'D'),(59,'F'),(0,'F'),(101,'输入错误'),(-1,'输入错误')]],
'l02-sum.cpp':[(f'{n}\n',f'整数和：{n*(n+1)//2}\n') for n in [0,1,2,10,10000]]+[('-1\n','输入错误\n'),('10001\n','输入错误\n')],
'l03-prime.cpp':[(f'{n}\n',('质数' if n in (2,3,17,97) else '不是质数')+'\n') for n in [0,1,2,3,4,9,17,49,97,100]]+[('-1\n','输入错误\n')],
'l04-triangle.cpp':[(f'{n}\n',''.join('#'*i+'\n' for i in range(1,n+1))) for n in [1,2,5,20]]+[('0\n','输入错误\n'),('21\n','输入错误\n')],
'l05-boundary.cpp':[(f'{n}\n',f'循环次数：{n}\n总和：{n*(n+1)//2}\n') for n in [0,1,2,7,1000]]+[('-1\n','输入错误\n')],
'l06-ticket.cpp':[
 ('5 6 17 18 64 65 -1\n','模拟票价：0\n模拟票价：10\n模拟票价：10\n模拟票价：20\n模拟票价：20\n模拟票价：10\n模拟票数：6；总额：70\n'),
 ('-1\n','模拟票数：0；总额：0\n'),('0 120 -1\n','模拟票价：0\n模拟票价：10\n模拟票数：2；总额：10\n'),('121 -1\n','输入错误\n'),('10\n','模拟票价：10\n输入错误：需要结束标记-1或人数超限\n')],
'project-ticket.cpp':[
 ('6 5 6 17 18 64 65\n','虚构批次：6人\n免费：1；半价：3；全价：2\n模拟总额：70\n'),
 ('0\n','虚构批次：0人\n免费：0；半价：0；全价：0\n模拟总额：0\n'),
 ('3 0 5 65\n','虚构批次：3人\n免费：2；半价：1；全价：0\n模拟总额：10\n'),
 ('3 10 20\n','输入错误\n'),
 ('1 121\n','输入错误\n')]
}
mutations={
'l01-grade.cpp':('score>=90','score>90'),
'l02-sum.cpp':('n*(n+1)/2','n*(n-1)/2'),
'l03-prime.cpp':('i*i<=n','i*i<n'),
'l04-triangle.cpp':('i<=n','i<n'),
'l05-boundary.cpp':('i<=n','i<n'),
'l06-ticket.cpp':('age<=5','age<5'),
'project-ticket.cpp':('age>=65','age>65')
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
