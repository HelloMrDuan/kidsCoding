"""True proportional bars, old #305 text fixtures retained."""
import json,subprocess,sys,itertools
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
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(text,width)',1)[0],env)
checks=0
for n in range(2,5):
 for v in itertools.product([0,1,2,5,30],repeat=n):
  raw=[(str(i),x) for i,x in enumerate(v)]
  for w in range(5,41):
   lens=env['lengths'](raw,w)
   assert len(lens)==n
   if max(v):
    assert max(lens)==w
    for x,l in zip(v,lens):
     assert l==0 if x==0 else 1<=l<=w
     if x and Fraction(w*x,max(v))>=1:assert abs(l-Fraction(w*x,max(v)))<=Fraction(1,2)
   else:assert lens==[0]*n
   checks+=1
def make(rows,w=20):return {'text':'|'.join(['项目,人数',*rows]),'width':w}
examples=[make(['跑步,30','跳绳,20','游泳,10']),make(['跑步,30','跳绳,20','游泳,10'],10),make(['A,5','B,15'],7),make(['A,0','B,20','C,1']),make(['A,0','B,0']),make(['A,5','B,5']),make(['A,abc','B,2']),make(['A,3','A,5']),make(['A,1','B,2'],2),make([])]
student=data['lesson']['practice']['starter'].replace('x=80  # TODO: 根据实际格数画柱','x=40+round(Fraction(400*size,width))').replace('\nexperiment(text,width)','\nprint("我的运动柱图")\nexperiment(text,width)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的运动柱图\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '80,35' in unrepaired
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u2-inherited-review/fixtures.json').read_text())['P3-U2-L03']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0].replace('\n','|'),'width':int(c['args'][1])})
 if c['expected']=='ERROR:ValueError':assert '需2至8条' in out
 else:assert out.split('旧文本柱图：\n')[1].split('\n横向柱宽')[0]==c['expected']
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent proportions',checks,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'proportionChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
