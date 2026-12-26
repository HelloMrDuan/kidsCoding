"""Exact aggregate campus report and real three-panel geometry, preserve #318 fixtures."""
import json,subprocess,sys,itertools,statistics,io,contextlib
from fractions import Fraction
from pathlib import Path
p=Path(__file__).parent;d=json.loads((p/'fixtures.json').read_text());ref=d['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items());r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=5)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(d['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs']);assert out==c['output'],(i,c,out);rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(text,threshold,digits)',1)[0],env)
checks=0;geometry=0
for n in range(3,6):
 for vs in itertools.product([0,1,3,10],repeat=n):
  if len(set(vs))<2:continue
  avg=statistics.mean(map(Fraction,vs));med=statistics.median(map(Fraction,vs));var=statistics.pvariance(map(Fraction,vs));rows0=[(str(i),v) for i,v in enumerate(vs)]
  for t in map(Fraction,['0.5','1','2']):
   for digits in range(3):
    a,m,u,b,fl=env['calculate'](rows0,t,digits);assert a==avg and m==med and sum(u)==100*10**digits and max(b)==20 and fl==[(v-avg)**2>t*t*var for v in vs];checks+=1
    if t==1 and digits==1:
     f=io.StringIO()
     with contextlib.redirect_stdout(f):env['draw'](rows0,a,u,b,fl,digits)
     lines=f.getvalue().splitlines();assert sum(l.startswith('LINE ') for l in lines)==2
     assert len([l for l in lines if l.startswith('POLYGON ')])==sum(v>0 for v in vs)+sum(x>0 for x in u)
     assert len([l for l in lines if l.startswith('DOT ')])==n+sum(v==0 for v in vs)
     for l in lines:
      if l.startswith('POLYGON '):
       pts=[tuple(map(int,s.split(','))) for s in l.split()[1:]];assert 3<=len(pts)<=48 and all(0<=x<=480 and 0<=y<=360 for x,y in pts)
     geometry+=1
def make(rows,t='1',digits=1):return {'text':'|'.join(['项目,数值',*rows]),'threshold':t,'digits':digits}
examples=[make(['跑步,30','跳绳,20','游泳,10']),make(['A,1','B,1','C,4']),make(['A,4','B,5','C,9'],'2',2),make(['A,1','B,1','C,3','D,3']),make(['A,0','B,5','C,10']),make(['A,1','B,1','C,1']),make(['A,abc','B,5','C,10']),make(['A,1','B,2','C,3'],'abc'),make(['A,1','B,2','C,3'],'1',3),make([])]
student=d['lesson']['practice']['starter'].replace('    pass  # TODO: 绘制三份实际图形','    draw(rows,avg,units,bars,flags,digits)').replace('\nexperiment(text,threshold,digits)','\nprint("我的校园数据报告")\nexperiment(text,threshold,digits)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的校园数据报告\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'POLYGON' not in unrepaired and 'POLYGON' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u2-inherited-review/fixtures.json').read_text())['P3-U2-L06']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0].replace('\n','|'),'threshold':c['args'][1],'digits':int(c['args'][2])})
 if c['expected']=='ERROR:ValueError':assert '需3至6项' in out
 else:assert out.split('\n占比合计：')[0]==c['expected'],(out,c['expected'])
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent aggregates',checks,'geometry',geometry,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'aggregateChecks':checks,'geometryChecks':geometry,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
