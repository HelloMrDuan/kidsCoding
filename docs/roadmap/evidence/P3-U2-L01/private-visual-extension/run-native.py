"""Actual bounded JSON aggregate extension preserving old fixture outputs."""
import json,subprocess,sys,itertools,statistics
from fractions import Fraction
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
  assert out==c['output'],(i,c,out,c['output'])
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(text,digits)',1)[0],env)
checked=0
for n in range(1,6):
 for values in itertools.product([-5,-1,0,2,9],repeat=n):
  a,b,s=env['avg_median'](list(values));assert a==statistics.mean(map(Fraction,values));assert b==statistics.median(map(Fraction,values));assert s==sorted(values)
  for digits in (0,1,2):
   exact=env['decimal'](a,digits);assert Fraction(exact)==Fraction(round(a*10**digits),10**digits)
  checked+=1
student=data['lesson']['practice']['starter'].replace('    pass  # TODO: 绘制真实聚合结果','    draw(ordered,avg,med)').replace('\nexperiment(text,digits)','\nprint("我的平均与中位数")\nexperiment(text,digits)')
examples=[{'text':t,'digits':d} for t,d in [('[1,2,3,4,5]',1),('[1,2,3,4,100]',1),('[-5,-1,0,3]',2),('[5,1,9,3]',1),('[0]',0),('[10,20]',2),('[]',1),('[10,"a"]',1),('[1,2]',3),('[1000,-1000,0]',0)]]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的平均与中位数\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert 'POLYGON' not in unrepaired and 'POLYGON' in practice[0]['actual']
# Original closed draft #300 exact five cases, including both invalids.
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u2-inherited-review/fixtures.json').read_text())['P3-U2-L01']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'digits':int(c['args'][1])})
 if c['expected']=='ERROR:ValueError':assert '输入须为' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent aggregates',checked,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'independentAggregates':checked,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
