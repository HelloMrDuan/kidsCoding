"""Real exact population variance and anomaly point geometry; original fixtures retained."""
import json,subprocess,sys,itertools,statistics,math
from fractions import Fraction
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items());r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=5)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs']);assert out==c['output'],(i,c,out);rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(text,threshold)',1)[0],env)
checks=0
for n in range(3,6):
 for values in itertools.product([-10,-1,0,2,20],repeat=n):
  if len(set(values))==1:continue
  rows0=[(str(i),v) for i,v in enumerate(values)];avg=statistics.mean(map(Fraction,values));var=statistics.pvariance(map(Fraction,values))
  for t in map(Fraction,['0.5','1','1.5','2','5']):
   a,b,flags=env['detect'](rows0,t);assert a==avg and b==var
   assert flags==[(v-avg)**2>t*t*var for v in values];checks+=1
assert env['detect']([('A',1),('B',1),('C',3),('D',3)],Fraction(1))[2]==[False]*4
def make(rows,t='1'):return {'text':'|'.join(['项目,数值',*rows]),'threshold':t}
examples=[make(['A,-100','B,10','C,11','D,12']),make(['A,10','B,11','C,12','D,100'],'1.5'),make(['A,1','B,1','C,3','D,3'],'1'),make(['A,1','B,1','C,3','D,3'],'0.5'),make(['A,1','B,2','C,3'],'2'),make(['A,1','B,1','C,1']),make(['A,abc','B,10','C,12']),make(['A,1','B,2','C,3'],'abc'),make(['A,1','B,2','C,3'],'0'),make(['A,-1000','B,1000','C,0'],'1')]
student=data['lesson']['practice']['starter'].replace('print(f"DOT {x} {y(v)} 6")  # TODO: 异常点使用大圆','print(f"DOT {x} {y(v)} {12 if flag else 6}")').replace('\nexperiment(text,threshold)','\nprint("我的异常点图")\nexperiment(text,threshold)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的异常点图\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert 'DOT 40' in unrepaired and unrepaired!=run(ref,examples[0])
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u2-inherited-review/fixtures.json').read_text())['P3-U2-L05']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0].replace('\n','|'),'threshold':c['args'][1]})
 if c['expected']=='ERROR:ValueError':assert '需3至8项' in out
 else:assert out.split('旧异常结果：\n')[1].split('\n平均精确值：')[0]==c['expected']
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent variance checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'varianceChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
