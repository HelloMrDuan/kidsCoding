"""Synthetic task list, genuine local day filter. No account or calendar access."""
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
env={};exec(ref.rsplit('\nexperiment(text,day)',1)[0],env)
checks=0
options=list(itertools.product(['周一','周二','周三'],[False,True]))
for n in range(5):
 for seq in itertools.product(options,repeat=n):
  values=[{'任务':f'示例{i}','星期':day,'完成':done} for i,(day,done) in enumerate(seq)]
  for day in env['DAYS']:
   parsed=env['read_tasks'](json.dumps(values,ensure_ascii=False),day);assert parsed==values
   selected=env['select'](parsed,day);assert selected==[r for r in values if r['星期']==day]
   checks+=1
def task(name,day,done):return {'任务':name,'星期':day,'完成':done}
a=task('数学作业','周一',False);b=task('读英语','周一',True);c=task('跑步','周二',False)
def m(rows,day='周一'):return {'text':json.dumps(rows,ensure_ascii=False,separators=(',',':')),'day':day}
examples=[m([a,b,c]),m([a,b,c],'周二'),m([a,b,c],'周三'),m([b]),m([]),m([task('虚构','周一',1)]),m([a],'周八'),m([task('虚构','周一','true')]),{'text':'不是 JSON','day':'周一'},m([{'任务':'虚构','星期':'周一'}])]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 显示已完成标记','if r["完成"]:print(f"DOT {x+27} 80 12")').replace('\nexperiment(text,day)','\nprint("我的虚构任务清单")\nexperiment(text,day)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构任务清单\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT' not in unrepaired and 'DOT' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u4-inherited-review/fixtures.json').read_text())['P3-U4-L01']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'day':c['args'][1]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'day selection checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'selectionChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
