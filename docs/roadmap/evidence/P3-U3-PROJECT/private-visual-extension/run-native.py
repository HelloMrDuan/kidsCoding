"""No actual requests: deterministic toy rules and virtual transport; fixed dummy config."""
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
env={};exec(ref.rsplit('\nexperiment(rules,scenario,text,timeout,cap)',1)[0],env)
checks=0
options=[{'耗时':t,'状态':s,**({'温度':20,'状况':'晴'} if s=='成功' else {})} for t in (0,1,3,7) for s in ('成功','超时','错误')]
for n in range(1,4):
 for seq in itertools.product(options,repeat=n):
  for timeout in (1,3,5,10):
   for cap in (1,2,3,4):
    eligible=[i for i,r in enumerate(seq[:cap]) if r['状态']=='成功' and r['耗时']<=timeout]
    stop=eligible[0]+1 if eligible else min(n,cap)
    result,trace=env['get_weather'](list(seq),timeout,cap);assert result==(seq[eligible[0]] if eligible else None)
    assert len(trace)==stop and trace[-1][2]==sum(min(r['耗时'],timeout) for r in seq[:stop]);checks+=1
ok='User-agent: *|Disallow: /admin/';block='User-agent: *|Disallow: /weather'
assert env['local_rule'](ok) is True and env['local_rule'](block) is False and env['local_rule']('bad') is None
a={'耗时':5,'状态':'超时'};b={'耗时':2,'状态':'成功','温度':18,'状况':'雨'};late={'耗时':7,'状态':'成功','温度':32,'状况':'晴'}
def m(seq,r=ok,s=1,t=3,c=3):return {'rules':r,'scenario':s,'text':json.dumps(seq,ensure_ascii=False,separators=(',',':')),'timeout':t,'cap':c}
examples=[m([a,b]),m([late,b]),m([late]),m([a,b],ok,1,3,1),m([b],block),m([b],ok,2),m([{'耗时':0,'状态':'成功','温度':-5,'状况':'雪'}]),m([{'耗时':2,'状态':'成功','温度':35,'状况':'晴'}]),m([b],'bad'),m([])]
student=d['lesson']['practice']['starter'].replace('end=x+25  # TODO: 使用真实虚拟时刻','end=30+400*b//scale').replace('\nexperiment(rules,scenario,text,timeout,cap)','\nprint("我的虚拟提醒项目")\nexperiment(rules,scenario,text,timeout,cap)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚拟提醒项目\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert unrepaired!=run(ref,examples[0])
assert '第1次' not in run(ref,m([b],block)) and '第1次' not in run(ref,m([b],ok,2))
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'virtual transport comparisons',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'virtualChecks':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
