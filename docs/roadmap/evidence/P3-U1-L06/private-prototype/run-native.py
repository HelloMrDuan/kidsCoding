"""Real temporary file round-trip independent expected aggregate; synthetic data only."""
import json,subprocess,sys,itertools,tempfile,csv,collections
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
env={};exec(ref.rsplit('\nexperiment(log_text)',1)[0],env)
options=[('Math','1'),('Math','180'),('Read','2'),('Code','3'),('Read','0'),('Math','181'),('XX','20'),('Read','x'),('Math','')]
combos=0
for n in range(4):
 for values in itertools.product(options,repeat=n):
  expected=collections.Counter();valid=0
  for subject,raw in values:
   if subject in ('Math','Read','Code') and raw.isdigit() and 1<=int(raw)<=180:expected[subject]+=int(raw);valid+=1
  with tempfile.TemporaryDirectory(prefix='kc-independent-study-') as tmp:
   path=Path(tmp);inp=path/'study.csv';out=path/'report.json'
   with inp.open('w',encoding='utf-8',newline='') as f:
    w=csv.writer(f,lineterminator='\n');w.writerow(['subject','minutes']);w.writerows(values)
   result,error=env['summarize'](inp);assert not error
   assert result=={'totals':dict(expected),'valid':valid,'invalid':len(values)-valid,'minutes':sum(expected.values())}
   env['save_report'](out,result)
   assert out.is_file() and out.stat().st_size>0
   assert json.loads(out.read_text())==result and env['load_report'](out)==result
  assert not path.exists()
  combos+=1
def make(rows):return {'log_text':'|'.join(['subject,minutes',*rows])}
examples=[make(['Code,30','Math,20','Code,10']),make(['Math,180','Math,1']),make(['Read,0','Code,181','Math,20']),make([]),{'log_text':'x,y|Math,10'},{'log_text':''},make(['Read,abc','Wrong,10']),make(['Read,20']),make(['Math,007','Code,1']),make(['Math,10,extra'])]
student=data['lesson']['practice']['starter'].replace('pass  # TODO: 绘制回读统计','draw(recovered["totals"])').replace('\nexperiment(log_text)','\nprint("我的学习统计器")\nexperiment(log_text)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的学习统计器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert 'POLYGON' not in unrepaired and 'POLYGON' in practice[0]['actual']
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'real file roundtrips and cleanup',combos,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'realTemporaryFileRoundtrips':combos,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
