"""Actual in-memory CSV parsing; independently constructed row/error fixtures."""
import json,subprocess,sys,itertools
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def raw(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 return subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=3)
def run(src,inputs):
 r=raw(src,inputs);assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);bad=raw(g['starter'],c['inputs'])
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':bad.stdout.rstrip('\n'),'wrongError':bad.stderr[-400:] if bad.returncode else None,'negativeDetected':bad.returncode!=0 or bad.stdout.rstrip('\n')!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
assert any('KeyError' in (r['wrongError'] or '') for r in rows if r['gate']==1)
env={};exec(ref.rsplit('\nexperiment(csv_text)',1)[0],env)
rowtypes=[('A,80',('A',80),None),('B,90',('B',90),None),('C,abc',None,'分数不是整数。'),('D,101',None,'分数须在0至100之间。'),('E',None,'缺少字段或多余列。'),('F,80,extra',None,'缺少字段或多余列。'),('"A,1",0',('A,1',0),None)]
checks=0
for n in range(5):
 for combination in itertools.product(rowtypes,repeat=n):
  t='id,score'+''.join('|'+row[0] for row in combination)
  expected=[x[1] for x in combination if x[1] is not None]
  errors=[f'第{i+2}行：{x[2]}' for i,x in enumerate(combination) if x[2]]
  assert env['read_scores'](t)==(expected,errors)
  checks+=1
assert env['read_scores']('')==([],[])
assert env['read_scores']('id|A')==([],['第1行：缺少必需字段或字段名重复。'])
student=data['lesson']['practice']['starter'].replace('pass  # TODO: 绘制有效匿名记录','draw(records)').replace('\nexperiment(csv_text)','\nprint("我的匿名CSV统计")\nexperiment(csv_text)')
examples=['id,score|A,80|B,90','id,score|A,80|B,90|C,abc|D,101','id|A','', 'id,score','id,score|"A,1",85|B,95','id,score|A|B,55','id,score|A,80,extra|B,0','id,score|A,abc|B,101','id,score|A,100|B,0']
practice=[]
for csv_text in examples:
 c={'csv_text':csv_text};out=run(student,c);assert out=='我的匿名CSV统计\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '平均分：85.00' in practice[0]['actual'] and '平均分：无数据' in practice[3]['actual']
assert 'A,1: 85' in practice[5]['actual']
unrepaired=run(data['lesson']['practice']['starter'],{'csv_text':examples[0]});assert 'POLYGON ' not in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive CSV combos',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveCsvCombos':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
