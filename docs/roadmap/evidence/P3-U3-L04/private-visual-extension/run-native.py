"""Fixed fictional configuration only; no live environment reads or secret display."""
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
env={};exec(ref.rsplit('\nexperiment(scenario,key)',1)[0],env)
checks=0
for n in range(1,13):
 for alphabet in ['demo','9876','xxxx']:
  value=(alphabet*12)[:n];mask=env['safe_secret'](json.dumps({'WEATHER_KEY':value}),'WEATHER_KEY')
  assert mask=='***' if n<=4 else mask==value[:2]+'***'+value[-2:]
  if value!='***':assert mask!=value
  checks+=1
for spec in ('{}','不是JSON','{"WEATHER_KEY":""}','{"WEATHER_KEY":false}'):
 try:env['safe_secret'](spec,'WEATHER_KEY')
 except ValueError:pass
 else:raise AssertionError('invalid fixture accepted')
def m(s,k):return {'scenario':s,'key':k}
examples=[m(1,'WEATHER_KEY'),m(2,'API_KEY'),m(6,'WEATHER_KEY'),m(6,'API_KEY'),m(3,'WEATHER_KEY'),m(4,'WEATHER_KEY'),m(5,'WEATHER_KEY'),m(1,'MISSING_KEY'),m(7,'WEATHER_KEY'),m(1,'其他')]
student=d['lesson']['practice']['starter'].replace('print("DOT 85 85 12")  # TODO: 标出安全输出','print("DOT 375 85 12")').replace('\nexperiment(scenario,key)','\nprint("我的虚构配置观察器")\nexperiment(scenario,key)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构配置观察器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
 assert 'abc12345' not in out and 'xy-demo-99' not in out
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT 85' in unrepaired
for r in rows:assert 'abc12345' not in r['wrongStarter'] and 'xy-demo-99' not in r['wrongStarter']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u3-inherited-review/fixtures.json').read_text())['P3-U3-L04']['cases']
for c in old:
 try:a=env['safe_secret'](*c['args'])
 except ValueError:a='ERROR:ValueError'
 assert a==c['expected']
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'dummy mask checks',checks,'legacy fixtures',len(old),'practice',len(practice),'no dummy raw display')
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'maskChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
