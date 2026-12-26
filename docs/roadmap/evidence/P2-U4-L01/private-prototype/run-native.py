"""Actual unittest and independent simple algebra/pair oracle."""
import json,subprocess,sys,itertools
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=5)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs'])
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(values,extra)',1)[0],env)
checks=0
for n in range(5):
 for values in itertools.product([-2,0,3],repeat=n):
  for extra in (0,1):
   a=env['run_tests'](env['add'],list(values),extra);b=env['run_tests'](env['mutant'],list(values),extra)
   assert a[:4]==(3+extra,[],[],True) and b[0]==3+extra and not b[3] and b[2]==[]
   assert set(b[1])==({'test_normal','test_negative','test_commutative'} if extra and len(set(values))>1 else {'test_normal','test_negative'})
   assert a[4]==(n*n if extra else 0)
   expected=0
   if extra:
    for x,y in itertools.product(values,repeat=2):
     expected+=1
     if x-y!=y-x:break
   assert b[4]==expected
   checks+=1
student=data['lesson']['practice']['starter'].replace('if False:  # TODO: 允许选择交换律属性测试','if extra:').replace('\nexperiment(values,extra)','\nprint("我的函数测试报告")\nexperiment(values,extra)')
examples=[{'values':[-2,0,3],'extra':e} for e in (1,0)]+[{'values':[3,3],'extra':1},{'values':[],'extra':1},{'values':[0],'extra':1},{'values':[-5,-2,0,3],'extra':1},{'values':[10000,-10000],'extra':1},{'values':list(range(12)),'extra':1},{'values':[1,2],'extra':2},{'values':[1],'extra':0}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的函数测试报告\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '属性实际组合数：正确 9，故意错误 2' in practice[0]['actual']
assert '属性实际组合数：正确 144，故意错误 2' in practice[7]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '属性实际组合数：正确 0，故意错误 0' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'actual suite pairs',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'actualSuitePairs':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
