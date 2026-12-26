"""True pie sector geometry preserving exact inherited share fixtures."""
import json,subprocess,sys,itertools,math,contextlib,io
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
checks=shapes=0
for n in range(2,6):
 for v in itertools.product([0,1,2,5],repeat=n):
  if not sum(v):continue
  r=[(str(i),x) for i,x in enumerate(v)]
  for d in (0,1,2):
   units=env['shares'](r,d);whole=100*10**d
   assert len(units)==n and sum(units)==whole and min(units)>=0
   best=v.index(max(v))
   for i,x in enumerate(v):
    ideal=Fraction(x*whole,sum(v))
    if i!=best:assert abs(units[i]-ideal)<=Fraction(1,2)
    if not x:assert units[i]==0
   f=io.StringIO()
   with contextlib.redirect_stdout(f):env['draw'](units,whole)
   polys=[l.split()[1:] for l in f.getvalue().splitlines()]
   assert len(polys)==sum(1 for u in units if u>0)
   # independently verify exact order/end point, circle radius rounding, bounds,
   # and polygon vertices <= original rendering cap.
   pos=0;pi=0
   for u in units:
    if not u:continue
    points=[tuple(map(int,t.split(','))) for t in polys[pi]];pi+=1
    assert len(points)<=48 and len(points)>=3 and points[0]==(240,180)
    for point,angle in [(points[1],-math.pi/2+2*math.pi*pos/whole),(points[-1],-math.pi/2+2*math.pi*(pos+u)/whole)]:
     assert math.hypot(point[0]-(240+120*math.cos(angle)),point[1]-(180+120*math.sin(angle)))<0.72
    assert all(0<=x<=480 and 0<=y<=360 for x,y in points)
    pos+=u;shapes+=1
   assert pos==whole;checks+=1
def make(rows,d=1):return {'text':'|'.join(['项目,金额',*rows]),'digits':d}
examples=[make(['餐饮,300','交通,200','学习,500']),make(['A,1','B,1','C,1']),make(['A,1','B,1','C,4']),make(['A,0','B,100']),make(['A,3','B,1'],0),make(['A,2','B,2','C,3'],2),make(['A,0','B,0']),make(['A,1','B,-1']),make(['A,1','A,5']),make(['A,10','B,20'],3)]
student=data['lesson']['practice']['starter'].replace('size=total_units//len(units)  # TODO: 真实份额','size=value').replace('\nexperiment(text,digits)','\nprint("我的预算饼图")\nexperiment(text,digits)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的预算饼图\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert unrepaired!=run(ref,examples[0])
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u2-inherited-review/fixtures.json').read_text())['P3-U2-L04']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0].replace('\n','|'),'digits':int(c['args'][1])})
 if c['expected']=='ERROR:ValueError':assert '需2至8项' in out
 else:assert out.split('旧占比结果：\n')[1].split('\n合计：')[0]==c['expected']
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent percent/geometry',checks,'checked sectors',shapes,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'shareChecks':checks,'sectorChecks':shapes,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
