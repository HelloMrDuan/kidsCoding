"""Actual deque queue logic; independent immutable two-channel FIFO oracle."""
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
env={};exec(ref.rsplit('\nexperiment(commands)',1)[0],env)
def independent(seq):
 normal=();priority=();served=();serial=0
 for raw in seq:
  a=raw.upper()
  if a in ('A','B','C','D','P-A','P-B','P-C','P-D'):
   serial+=1
   if a.startswith('P-'):priority+=((a,serial),)
   else:normal+=((a,serial),)
  elif a=='SERVE':
   if priority:served+=(priority[0],);priority=priority[1:]
   elif normal:served+=(normal[0],);normal=normal[1:]
 return list(normal),list(priority),list(served),serial
checks=0
for n in range(6):
 for seq in itertools.product(['A','B','C','P-A','P-B','SERVE','?'],repeat=n):
  values=list(seq);before=values.copy()
  normal,priority,served,m,total=env['run_queue'](values)
  assert values==before and (normal,priority,served,total)==independent(values) and len(m)==len(values)
  assert sorted(t[1] for t in normal+priority+served)==list(range(1,total+1))
  for group in [[t[1] for t in served+normal if not t[0].startswith('P-')],[t[1] for t in served+priority if t[0].startswith('P-')]]:
   assert group==sorted(group)
  checks+=1
student=data['lesson']['practice']['starter'].replace('if priority and not normal:  # TODO: 优先队列先服务','if priority:').replace('\nexperiment(commands)','\nprint("我的游乐园取号窗口")\nexperiment(commands)')
examples=[['A','B','P-A','P-B','SERVE','SERVE','SERVE','SERVE'],['A','B','C','SERVE','SERVE','SERVE'],['A','P-A','B','SERVE'],['A','A','P-A','P-A','SERVE'],['SERVE','SERVE'],[],['A','?','B','SERVE','serve'],['A','B','C','D','P-A','P-B','P-C','P-D','A','B','P-A','P-B'],['D','C','SERVE','P-C','B','SERVE'],['P-D','SERVE','D','SERVE']]
practice=[]
for commands in examples:
 c={'commands':commands}
 out=run(student,c);assert out=='我的游乐园取号窗口\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '叫号顺序：[P-A, P-B, A, B]' in practice[0]['actual']
unrepaired=run(data['lesson']['practice']['starter'],{'commands':examples[0]});assert '叫号顺序：[A, B, P-A, P-B]' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveSequences':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
