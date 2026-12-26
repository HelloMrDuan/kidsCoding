"""Actual authored stack program, independent immutable undo/redo state oracle."""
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
 history=();redo=()
 for raw in seq:
  a=raw.upper()
  if a in ('A','B','C','D'):history,redo=history+(a,),()
  elif a=='UNDO' and history:history,redo=history[:-1],redo+(history[-1],)
  elif a=='REDO' and redo:history,redo=history+(redo[-1],),redo[:-1]
 return list(history),list(redo)
checks=0
for n in range(6):
 for seq in itertools.product(['A','B','C','D','UNDO','REDO','?'],repeat=n):
  values=list(seq);before=values.copy()
  h,r,m=env['run_actions'](values)
  assert values==before and (h,r)==independent(values) and len(m)==len(values)
  checks+=1
student=data['lesson']['practice']['starter'].replace('pass  # TODO: 新绘画后清空旧重做栈','undone.clear()').replace('\nexperiment(commands)','\nprint("我的撤销画板")\nexperiment(commands)')
examples=[['A','B','UNDO','REDO'],['A','B','UNDO','C','REDO'],['A','B','C','UNDO'],['A','UNDO','UNDO'],['UNDO','REDO'],[],['A','?','B','UNDO','redo'],['A','B','C','D','A','B','C','D','A','B','C','D'],['A','B','C','UNDO','UNDO','REDO'],['D','UNDO','D']]
practice=[]
for commands in examples:
 c={'commands':commands}
 out=run(student,c);assert out=='我的撤销画板\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '最终动作：[A, C]' in practice[1]['actual'] and '重做：[]' in practice[1]['actual']
unrepaired=run(data['lesson']['practice']['starter'],{'commands':examples[1]})
assert '最终动作：[A, C, B]' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveSequences':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
