"""Fictional aliases and extension codes only; no real contact access."""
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
env={};exec(ref.rsplit('\nexperiment(text,name)',1)[0],env)
checks=0
for n in range(1,5):
 for ext in itertools.product(['分机01','分机101','分机9999'],repeat=n):
  cards=[{'姓名':f'虚构{i}','电话':x} for i,x in enumerate(ext)]
  parsed=env['read_cards'](json.dumps(cards,ensure_ascii=False));assert parsed==cards
  for i,r in enumerate(cards):assert env['select'](parsed,r['姓名'])==(i,r);checks+=1
  assert env['select'](parsed,'不存在') is None
def r(name,tel):return {'姓名':name,'电话':tel}
a=r('小雨','分机101');b=r('乐乐','分机102');c=r('阿星','分机103')
def m(rows,name):return {'text':json.dumps(rows,ensure_ascii=False,separators=(',',':')),'name':name}
examples=[m([a,b,c],'乐乐'),m([a,b,c],'阿星'),m([a],'小雨'),m([a],'不存在'),m([r('示例','分机01')],'示例'),m([r('示例','假号码')],'示例'),m([a,a],'小雨'),m([],'小雨'),{'text':'不是 JSON','name':'小雨'},m([a],'')]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 标记选中卡片','if i==idx:print(f"DOT 15 {y+15} 9");print(f"LINE 210 {y+15} 290 180")').replace('\nexperiment(text,name)','\nprint("我的虚构通讯录")\nexperiment(text,name)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构通讯录\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT' not in unrepaired and 'DOT' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-existing-reconciliation/fixtures.json').read_text())['main']['P3-U1-L03']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'name':c['args'][1]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out or '未找到' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'fictional selection checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'selectionChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
