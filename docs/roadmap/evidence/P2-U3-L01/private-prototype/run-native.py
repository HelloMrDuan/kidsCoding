"""Run actual recursive Python and verify shape count/connection geometry."""
import json,subprocess,sys,collections,math
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=3)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs'])
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(depth,angle)',1)[0],env)
checks=0
for depth in range(6):
 lengths=[];length=80
 for level in range(depth+1):
  lengths += [length]*(2**level);length=max(1,length*2//3)
 for angle in range(10,66):
  segments=env['branches'](depth,80,240,300,-90,angle)
  assert len(segments)==2**(depth+1)-1 and collections.Counter(s[0] for s in segments)==collections.Counter(lengths)
  assert all(0<=x<=480 and 0<=nx<=480 and 0<=y<=360 and 0<=ny<=360 for l,x,y,nx,ny in segments)
  assert segments[0][1:]==(240,300,240,220)
  def inspect(i,d):
   l,x,y,nx,ny=segments[i]
   if d==0:return i+1
   child=max(1,l*2//3)
   assert segments[i+1][0:3]==(child,nx,ny)
   second=inspect(i+1,d-1)
   assert segments[second][0:3]==(child,nx,ny)
   return inspect(second,d-1)
  assert inspect(0,depth)==len(segments)
  checks+=1
for d in (-1,-2):
 try:env['branches'](d,80,240,300,-90,30)
 except ValueError as e:assert '预算停止' in str(e)
 else:raise AssertionError('negative guard did not terminate')
student=data['lesson']['practice']['starter'].replace('spread = 30  # TODO: 同一个递归参数读取用户选择的分枝角','spread = angle').replace('\nexperiment(depth,angle)','\nprint("我的递归树")\nexperiment(depth,angle)')
examples=[{'depth':3,'angle':20},{'depth':3,'angle':45},{'depth':3,'angle':60},{'depth':0,'angle':30},{'depth':5,'angle':30},{'depth':1,'angle':65},{'depth':-1,'angle':30},{'depth':6,'angle':30},{'depth':2,'angle':5},{'depth':2,'angle':10}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的递归树\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '树枝数：15' in practice[0]['actual'] and '树枝数：1' in practice[3]['actual']
assert practice[0]['actual']!=practice[1]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '分枝角：30度' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive depth/angle combinations',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'depthAngleChecks':checks,'negativeGuardVerified':True,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
