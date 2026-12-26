"""Fictional filename text cleanup only; no filesystem operations, old #529 fixtures retained."""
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
env={};exec(ref.rsplit('\nexperiment(text,sep)',1)[0],env)
checks=0
opts=['虚构 a.txt','a/b:c*.txt','照片 1.png','///',' ','..','引号"例']
for n in range(1,4):
 for values in itertools.product(opts,repeat=n):
  for sep in ('_','-'):
   actual=env['clean_filenames'](values,sep);expected=[''.join(c for c in v.strip().replace(' ',sep) if c not in '/\\:*?"<>|') for v in values]
   if any(not v or v in ('.','..') for v in expected):assert actual is None
   else:assert actual==expected and len(actual)==len(values)
   checks+=1
def m(text,sep='_'):return {'text':text,'sep':sep}
examples=[m('["我的 日记.txt","报告 2026 v1.md","a/b:c*.txt"]'),m('["照片 1.png","笔记:草稿.md"]','-'),m('["文件.txt"]'),m('["///"]'),m('[" "]'),m('["."]'),m('["引号\\"例"]'),m('不是 JSON'),m('{"文件":"a.txt"}'),m('["文件.txt"]','')]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 标记改变','if a!=b:print(f"DOT 240 {y+15} 8")').replace('\nexperiment(text,sep)','\nprint("我的虚构标签整理器")\nexperiment(text,sep)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构标签整理器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT' not in unrepaired and 'DOT' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-existing-reconciliation/fixtures.json').read_text())['l04']['cases']
for c in old:
 out=run(ref,m(*c['args']))
 if c['expected']=='ERROR:ValueError':assert '错误' in out or '失败' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'local label comparisons',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'labelChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
