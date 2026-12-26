"""Offline native checks of fixed reviewed lesson samples. Not a learner code sandbox."""
import json,subprocess,tempfile,pathlib,os,resource
from collections import Counter
ROOT=pathlib.Path(__file__).resolve().parent
GXX='/usr/bin/g++'
cases={
'l01-week-temperature.cpp':[(s,'七天总和：'+str(sum(v))+'\n平均：'+f'{sum(v)/7:.2f}'+'\n') for v in [[1,2,3,4,5,6,7],[-7,-6,-5,-4,-3,-2,-1],[0]*7,[1,1,1,1,1,1,2],[-50,60,0,0,0,0,0]] for s in [' '.join(map(str,v))+'\n']]+[('1 2 3\n','输入错误\n'),('61 1 2 3 4 5 6\n','输入错误\n')],
'l02-maximum.cpp':[('5 -5 -2 -9 -2 -3\n','最大值：-2；首次下标：1\n'),('4 2 9 9 1\n','最大值：9；首次下标：1\n'),('1 0\n','最大值：0；首次下标：0\n'),('1 -4\n','最大值：-4；首次下标：0\n'),('0\n','输入错误\n'),('2 1\n','输入错误\n')],
'l03-reverse.cpp':[(s+'\n','反转：'+s[::-1]+'\n') for s in ['Hello','Coder Bee','a','', 'aba']]+[('虚构\n','本例仅ASCII字符\n'),('x'*41+'\n','输入错误\n')],
'l04-functions.cpp':[('3 2.5\n','面积：7.50\n周长：11.00\n'),('0 4\n','面积：0.00\n周长：8.00\n'),('10 10\n','面积：100.00\n周长：40.00\n'),('-1 2\n','输入错误\n'),('bad 2\n','输入错误\n')],
'l05-reference.cpp':[(f'{n}\n',f'值传递返回：{n+5}；原变量：{n}\n引用传递后原变量：{n+5}\n') for n in [-1000,-1,0,7,1000]]+[('1001\n','输入错误\n')],
'l06-score-manager.cpp':[('3 59 60 100\n','虚构记录：3；总分：219；及格数：2\n平均：73.00\n'),('1 60\n','虚构记录：1；总分：60；及格数：1\n平均：60.00\n'),('3 0 1 1\n','虚构记录：3；总分：2；及格数：0\n平均：0.67\n'),('0\n','输入错误\n'),('2 100 101\n','输入错误\n'),('2 1\n','输入错误\n')],
'project-score-manager.cpp':[('2 60 80 3 0 60 90\n','虚构A组：最高80，及格2，平均70.00\n虚构B组：最高90，及格2，平均50.00\n平均差(A-B)：20.00\n'),('1 60 1 60\n','虚构A组：最高60，及格1，平均60.00\n虚构B组：最高60，及格1，平均60.00\n平均差(A-B)：0.00\n'),('1 0 1 100\n','虚构A组：最高0，及格0，平均0.00\n虚构B组：最高100，及格1，平均100.00\n平均差(A-B)：-100.00\n'),('0\n','输入错误\n'),('1 50 1 101\n','输入错误\n')]
}
mutations={
'l01-week-temperature.cpp':('static_cast<double>(sum)/temps.size()','sum/7'),
'l02-maximum.cpp':('maximum=values[0]','maximum=0'),
'l03-reverse.cpp':('result+=text[i-1]','result+=text[text.size()-i]'),
'l04-functions.cpp':('return 2*(w+h);','return w+h;'),
'l05-reference.cpp':('void add_reference(int& n){n+=5;}','void add_reference(int& n){n+=0;}'),
'l06-score-manager.cpp':('scores[i]>=60','scores[i]>60'),
'project-score-manager.cpp':('v>=60','v>60')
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
