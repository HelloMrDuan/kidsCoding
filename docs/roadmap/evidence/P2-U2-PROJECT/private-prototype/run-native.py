"""Actual local simulation of messages, no network or external messaging."""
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
env={};exec(ref.rsplit('\nexperiment(commands,category)',1)[0],env)
def independent(seq):
 wait=[];done=[];canceled=[];seen=set();states={}
 for raw in seq:
  a=raw.upper()
  if a in ['A','B','C','D'] and a not in seen:
   seen.add(a);wait.append(a);states[a]='等待'
  elif a in ['PROCESS','DRAIN']:
   n=min(len(wait),1) if a=='PROCESS' else len(wait)
   chosen,wait=wait[:n],wait[n:]
   done+=chosen
   for k in chosen:states[k]='完成'
  elif a=='UNDO' and wait:
   k=wait[-1];wait=wait[:-1];canceled.append(k);states[k]='取消'
 return wait,done,canceled,seen,states
checks=0
for n in range(7):
 for seq in itertools.product(['A','B','C','PROCESS','DRAIN','UNDO','?'],repeat=n):
  values=list(seq);before=values.copy()
  q,d,c,seen,states,m=env['run_center'](values)
  assert values==before and (q,d,c,seen,states)==independent(values)
  assert len(q+d+c)==len(seen) and set(q+d+c)==seen
  checks+=1
student=data['lesson']['practice']['starter'].replace('if True]  # TODO: 根据实际类别筛选','if category == "ALL" or CATEGORIES[k] == category]').replace('\nexperiment(commands,category)','\nprint("我的本机匿名消息中心")\nexperiment(commands,category)')
examples=[{'commands':['A','B','C','DRAIN'],'category':'NOTICE'},{'commands':['A','B','C','UNDO','PROCESS','D','A','DRAIN'],'category':'ALL'},{'commands':['A','A','PROCESS','A'],'category':'ALL'},{'commands':['A','UNDO','A','PROCESS'],'category':'QA'},{'commands':['A','PROCESS','B','C','UNDO','UNDO','UNDO'],'category':'ALL'},{'commands':['UNDO','PROCESS','DRAIN'],'category':'ALL'},{'commands':[],'category':'ALL'},{'commands':['D','A','DRAIN'],'category':'REMINDER'},{'commands':['A','?','B','PROCESS'],'category':'QA'},{'commands':['A'],'category':'WRONG'}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的本机匿名消息中心\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '筛选 NOTICE 的完成消息：[A, C]' in practice[0]['actual']
assert '取消：[C]' in practice[1]['actual'] and '完成：[A, B, D]' in practice[1]['actual']
assert '取消：[A]' in practice[3]['actual'] and '完成：[]' in practice[3]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '筛选 NOTICE 的完成消息：[A, B, C]' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveSequences':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
