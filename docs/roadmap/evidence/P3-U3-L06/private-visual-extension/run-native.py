"""Offline reminder flow with explicit safety stops, no network or real secrets."""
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
env={};exec(ref.rsplit('\nexperiment(text,date,rules,agent,scenario)',1)[0],env)
allow='User-agent: *|Disallow: /admin/';block='User-agent: *|Disallow: /weather'
def w(t,c):return json.dumps({'天气':[{'日期':'2026-10-01','温度':t,'状况':c}]},ensure_ascii=False,separators=(',',':'))
checks=0
for rules in (allow,block,'bad'):
 for config in (1,2,3,4):
  for temp,condition,date in itertools.product([-10,0,1,20,29,30,50],['晴','雨','雪'],['2026-10-01','2026-10-09']):
   result,passed=env['alert'](w(temp,condition),date,rules,'*',config)
   if rules=='bad':assert passed==0 and '规则输入错误' in result
   elif rules==block:assert passed==0 and '禁止访问' in result
   elif config!=1:assert passed==1 and '配置缺失' in result
   elif date!='2026-10-01':assert passed==2 and '找不到' in result
   else:
    assert passed==3
    if condition=='雨':assert '带伞' in result
    elif temp>=30:assert '防暑' in result
    elif temp<=0:assert '保暖' in result
    else:assert '天气正常' in result
   checks+=1
assert env['alert']('不是JSON','bad',block,'*',4)[1]==0
def m(text,rules=allow,scenario=1,date='2026-10-01',agent='*'):return {'text':text,'rules':rules,'scenario':scenario,'date':date,'agent':agent}
examples=[m(w(32,'雨')),m(w(20,'晴')),m(w(32,'晴')),m(w(-2,'雪')),m(w(20,'晴'),block),m('坏JSON',block,4),m(w(20,'晴'),allow,2),m(w(20,'晴'),allow,1,'2026-10-09'),m('坏JSON'),m(w(20,'晴'),'bad')]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 标记已实际通过步骤','if i<passed:print(f"DOT {x+57} 75 9")').replace('\nexperiment(text,date,rules,agent,scenario)','\nprint("我的模拟提醒助手")\nexperiment(text,date,rules,agent,scenario)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的模拟提醒助手\n'+run(ref,c);assert 'example-only' not in out;practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT' not in unrepaired and 'DOT' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u3-inherited-review/fixtures.json').read_text())['P3-U3-L06']['cases']
for c in old:
 text,date,rules,agent,envjson=c['args'];e=json.loads(envjson);scenario=1 if isinstance(e.get('WEATHER_KEY'),str) and e['WEATHER_KEY'] else 2
 out=run(ref,m(text,rules.replace('\n','|'),scenario,date,agent))
 if c['expected']=='ERROR:ValueError':assert '缺失' in out or '找不到' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'synthetic safety-flow checks',checks,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'safetyFlowChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
