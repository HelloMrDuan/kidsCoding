"""Actual weather text normalization and connected geometry, legacy fixtures retained."""
import json,subprocess,sys,itertools,math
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
env={};exec(ref.rsplit('\nexperiment(text,height)',1)[0],env)
checks=0
for n in range(2,6):
 for values in itertools.product([-10,0,5,20],repeat=n):
  if min(values)==max(values):continue
  for height in range(2,9):
   norm=env['normalize'](values,height);lo,hi=min(values),max(values)
   assert len(norm)==n and min(norm)==0 and max(norm)==height-1
   for v,r in zip(values,norm):
    expected=Fraction((v-lo)*(height-1),hi-lo)
    assert abs(expected-r)<=Fraction(1,2)
    if abs(expected-r)==Fraction(1,2):assert r%2==0
   checks+=1
def make(rows,h=5):return {'text':'|'.join(['日期,温度',*rows]),'height':h}
examples=[make(['D1,20','D2,35','D3,22']),make(['D1,20','D2,22','D3,35']),make(['D1,10','D2,-20','D3,3'],8),make(['D1,30','D2,29','D3,28'],2),make(['D1,1','D2,1']),make(['D1,20','D2,']),make(['D1,20','D1,30']),make(['D1,20','D2,abc']),make(['D1,20','D2,23'],1),make([])]
student=data['lesson']['practice']['starter'].replace('for (x,y),(nx,ny) in []:print','for (x,y),(nx,ny) in zip(coords,coords[1:]):print').replace('\nexperiment(text,height)','\nprint("我的天气折线")\nexperiment(text,height)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的天气折线\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert len([l for l in unrepaired.splitlines() if l.startswith('LINE ')])==1
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-existing-reconciliation/fixtures.json').read_text())['main']['P3-U2-L02']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0].replace('\n','|'),'height':int(c['args'][1])})
 if c['expected']=='ERROR:ValueError':assert '需2至8条' in out
 else:assert out.split('旧文本图：\n')[1].split('\n连线保持')[0]==c['expected']
print('native gates',len(rows),'negative',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'normalization checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'normalizationChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
