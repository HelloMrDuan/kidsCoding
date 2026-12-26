"""Local simulated FIFO center only; no actual network or real messages."""
import json,subprocess,sys,itertools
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
env={};exec(ref.rsplit('\nexperiment(commands,retries)',1)[0],env)
checks=0
def independent(seq,retries):
 pending=[];done=[];failed=[];serial=0
 for action in seq:
  a=action.upper()
  if a in ('A','B','C','D','F-A','F-B','F-C','F-D','X-A','X-B','X-C','X-D'):
   serial+=1;pending.append((a,serial))
  elif a in ['PROCESS','DRAIN']:
   count=min(1,len(pending)) if a=='PROCESS' else len(pending)
   selected,pending=pending[:count],pending[count:]
   for msg,num in selected:
    (failed if msg.startswith('X-') or (msg.startswith('F-') and retries==0) else done).append((msg,num))
 return pending,done,failed,serial
for n in range(6):
 for seq in itertools.product(['A','B','F-A','X-A','PROCESS','DRAIN','?'],repeat=n):
  for retries in range(4):
   values=list(seq);before=values.copy()
   q,d,f,m,serial=env['run_center'](values,retries)
   assert values==before and (q,d,f,serial)==independent(values,retries) and len(m)==len(values)
   assert sorted(x[1] for x in q+d+f)==list(range(1,serial+1))
   assert [x[1] for x in d]==sorted(x[1] for x in d) and [x[1] for x in f]==sorted(x[1] for x in f)
   checks+=1
student=data['lesson']['practice']['starter'].replace('run_center(commands,0)  # TODO: 使用输入的重试上限','run_center(commands,retries)').replace('\nexperiment(commands,retries)','\nprint("我的本机模拟消息中心")\nexperiment(commands,retries)')
examples=[{'commands':['F-A','X-B','C','DRAIN'],'retries':1},{'commands':['A','B','C','DRAIN'],'retries':1},{'commands':['X-A','B','DRAIN'],'retries':0},{'commands':['X-A','X-B','DRAIN'],'retries':3},{'commands':['A','A','B','PROCESS','DRAIN'],'retries':0},{'commands':['PROCESS'],'retries':1},{'commands':[],'retries':1},{'commands':['A','?','F-A','PROCESS'],'retries':2},{'commands':['A','B','F-C','X-D','DRAIN','A','B'],'retries':1},{'commands':['PROCESS'],'retries':4}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的本机模拟消息中心\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert 'F-A#1 完成，尝试 2 次' in practice[0]['actual'] and 'X-B#2 失败，尝试 2 次' in practice[0]['actual']
assert 'X-A#1 失败，尝试 4 次' in practice[3]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert 'F-A#1 失败，尝试 1 次' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive sequence/retry pairs',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveSequenceRetryPairs':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
