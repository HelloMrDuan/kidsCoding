"""Independent checks of two-period comparisons, corrected share and actual graphics."""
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
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs']);assert out==c['output'],(i,c,out,c['output']);rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(text,threshold)',1)[0],env)
checks=geometry=0
options=list(itertools.product([0,1,3],[0,1,3]))
for n in range(3,5):
 for pairs in itertools.product(options,repeat=n):
  if not sum(b for a,b in pairs):continue
  rows0=[(str(i),a,b) for i,(a,b) in enumerate(pairs)]
  delta=[b-a for a,b in pairs];avg=statistics.mean(map(Fraction,delta));med=statistics.median(map(Fraction,delta));var=statistics.pvariance(map(Fraction,delta))
  for t in map(Fraction,['0.5','1','2']):
   ds,a,m,flags,units=env['calculate'](rows0,t);assert ds==delta and a==avg and m==med and sum(units)==1000 and min(units)>=0
   assert flags==[var>0 and (v-avg)**2>t*t*var for v in delta];checks+=1
   if t==1:
    f=io.StringIO()
    with contextlib.redirect_stdout(f):env['draw'](rows0,ds,a,flags,units)
    lines=f.getvalue().splitlines();assert sum(l.startswith('LINE ') for l in lines)==3
    assert sum(l.startswith('POLYGON ') for l in lines)==sum(int(x>0)+int(y>0) for x,y in pairs)+sum(u>0 for u in units)
    for l in lines:
     if l.startswith('POLYGON '):
      coords=[tuple(map(int,q.split(','))) for q in l.split()[1:]];assert 3<=len(coords)<=48 and all(0<=x<=480 and 0<=y<=360 for x,y in coords)
    geometry+=1
def make(rows,t='1'):return {'text':'|'.join(['项目,前,后',*rows]),'threshold':t}
examples=[make(['A,10,20','B,20,10','C,5,5']),make(['A,10,20','B,20,10','C,5,5'],'2'),make(['A,0,1','B,0,1','C,0,1']),make(['A,2,1','B,3,2','C,4,3']),make(['A,1,1','B,2,1','C,3,4']),make(['A,0,0','B,0,8','C,0,4']),make(['A,1,0','B,2,0','C,3,0']),make(['A,1,abc','B,2,10','C,3,3']),make(['A,1,3','A,2,3','C,3,3']),make([])]
student=d['lesson']['practice']['starter'].replace('    pass  # TODO: 输出自己的比较图','    draw(rows,delta,avg,flags,units)').replace('\nexperiment(text,threshold)','\nprint("我的前后校园统计")\nexperiment(text,threshold)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的前后校园统计\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'POLYGON' not in unrepaired and 'POLYGON' in practice[0]['actual']
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent comparisons',checks,'geometry',geometry,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'comparisonChecks':checks,'geometryChecks':geometry,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
