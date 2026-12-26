"""Offline native checks of fixed reviewed lesson samples. Not a learner code sandbox."""
import json,subprocess,tempfile,pathlib,os,resource
from collections import Counter
ROOT=pathlib.Path(__file__).resolve().parent
GXX='/usr/bin/g++'
cases={
'l01-hello.cpp':[('Hello\n','Hello, Hello!\n'),('Coder Bee\n','Hello, Coder Bee!\n'),('晓晓示例\n','Hello, 晓晓示例!\n'),('\n','输入错误\n'),('x'*41+'\n','输入错误\n')],
'l02-numbers.cpp':[('7 2\n','整数商：3\n浮点商：3.50\n'),('-7 2\n','整数商：-3\n浮点商：-3.50\n'),('8 4\n','整数商：2\n浮点商：2.00\n'),('0 5\n','整数商：0\n浮点商：0.00\n'),('5 0\n','输入错误\n'),('x 3\n','输入错误\n')],
'l03-circle.cpp':[('2\n','面积：12.57\n'),('1.5\n','面积：7.07\n'),('0\n','面积：0.00\n'),('10\n','面积：314.16\n'),('-1\n','输入错误\n'),('abc\n','输入错误\n')],
'l04-bool.cpp':[('5 5 10\n','等于下界：true\n大于上界：false\n在区间内：true\n'),('10 5 10\n','等于下界：false\n大于上界：false\n在区间内：true\n'),('11 5 10\n','等于下界：false\n大于上界：true\n在区间内：false\n'),('4 5 10\n','等于下界：false\n大于上界：false\n在区间内：false\n'),('5 10 5\n','输入错误\n')],
'l05-string.cpp':[('Ada\nA\n','小组：A\n昵称：Ada\n字符数：3\n'),('Coder Bee\nB\n','小组：B\n昵称：Coder Bee\n字符数：9\n'),('X\nZ\n','小组：Z\n昵称：X\n字符数：1\n'),('Name\nAB\n','输入错误\n'),('名字\nA\n','输入错误：本例仅ASCII昵称\n'),('\nA\n','输入错误\n')],
'l06-toolbox.cpp':[('area 3 2.5\n','矩形面积：7.50\n'),('average 7 2\n','平均：4.50\n'),('compare 3 3\n','相等：true\n'),('compare 3 4\n','相等：false\n'),('unknown 3 4\n','未知功能\n'),('area -1 3\n','输入错误\n')],
'project-toolbox.cpp':[('Demo A\n3 10 4 2.5\n','虚构方案：Demo A\n每组整数人数：3；余数：1\n每组平均：3.33\n场地面积：10.00\n恰好分组：false\n'),('Demo B\n4 12 5 7\n','虚构方案：Demo B\n每组整数人数：3；余数：0\n每组平均：3.00\n场地面积：35.00\n恰好分组：true\n'),('Zero\n5 0 0 2\n','虚构方案：Zero\n每组整数人数：0；余数：0\n每组平均：0.00\n场地面积：0.00\n恰好分组：true\n'),('Bad\n0 10 3 4\n','输入错误\n'),('Bad\n4 -2 3 4\n','输入错误\n')]
}
mutations={
'l01-hello.cpp':('<< nickname <<','<< "world" <<'),
'l02-numbers.cpp':('static_cast<double>(a) / static_cast<double>(b)','static_cast<double>(a / b)'),
'l03-circle.cpp':('pi * radius * radius','2 * pi * radius'),
'l04-bool.cpp':('value >= low && value <= high','value >= low || value <= high'),
'l05-string.cpp':('nickname.size() << "\\n"','(nickname.size() + 1) << "\\n"'),
'l06-toolbox.cpp':('(a + b) / 2.0','a + b'),
'project-toolbox.cpp':('static_cast<double>(students) / groups','static_cast<double>(students / groups)')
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
