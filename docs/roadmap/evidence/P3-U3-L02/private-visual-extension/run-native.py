"""Real JSON date lookup in offline fixture transport; no network."""
import json,subprocess,sys,itertools
from pathlib import Path
p=Path(__file__).parent;d=json.loads((p/'fixtures.json').read_text());ref=d['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items());r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=5)
 assert r.returncode==0,r.stderr;return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(d['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs']);assert out==c['output'],(i,c,out);rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(text,date)',1)[0],env)
checks=0
options=[(-10,'雪'),(0,'阴'),(18,'雨'),(30,'晴')]
for n in range(1,5):
 for vals in itertools.product(options,repeat=n):
  records=[{'日期':f'2026-10-{i+1:02}','温度':t,'状况':c} for i,(t,c) in enumerate(vals)]
  parsed=env['read_weather'](json.dumps({'天气':records},ensure_ascii=False));assert parsed==records
  for i,r in enumerate(records):assert env['select'](parsed,r['日期'])==(i,r);checks+=1
  assert env['select'](parsed,'2026-10-09') is None
for v in (True,False,'20',None,61,-51,1.5):
 assert env['read_weather'](json.dumps({'天气':[{'日期':'2026-10-01','温度':v,'状况':'晴'}]})) is None
def r(day,temp,cond):return {'日期':day,'温度':temp,'状况':cond}
def make(records,date):return {'text':json.dumps({'天气':records},ensure_ascii=False,separators=(',',':')),'date':date}
r1=r('2026-10-01',20,'晴');r2=r('2026-10-02',18,'雨');r3=r('2026-10-03',-5,'雪')
examples=[make([r1,r2,r3],'2026-10-02'),make([r1,r2,r3],'2026-10-03'),make([r1],'2026-10-01'),make([r1],'2026-10-09'),make([r('2026-10-01',0,'阴')],'2026-10-01'),make([r('2026-10-01',True,'晴')],'2026-10-01'),make([r1,r1],'2026-10-01'),make([],'2026-10-01'),{'text':'不是 JSON','date':'2026-10-01'},make([r1],'')]
student=d['lesson']['practice']['starter'].replace('print("DOT 59 35 12")  # TODO: 查询位置','print(f"DOT {59+65*idx} 35 12")').replace('\nexperiment(text,date)','\nprint("我的模拟天气查询")\nexperiment(text,date)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的模拟天气查询\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT 59 35 12' in unrepaired and 'DOT 124 35 12' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u3-inherited-review/fixtures.json').read_text())['P3-U3-L02']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'date':c['args'][1]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out or '未找到' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'synthetic query checks',checks,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'queryChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
