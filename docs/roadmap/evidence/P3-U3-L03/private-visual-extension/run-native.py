"""Genuine Python over synthetic virtual-time records. No sleep or network."""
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
env={};exec(ref.rsplit('\nexperiment(text,timeout,limit)',1)[0],env)
checks=0
options=[{'耗时':t,'状态':s,**({'数据':str(t)} if s=='成功' else {})} for t in (0,1,3,7) for s in ('成功','超时','错误')]
for n in range(1,4):
 for seq in itertools.product(options,repeat=n):
  for timeout in (1,3,5,10):
   for cap in (1,2,3,5):
    eligible=[i for i,r in enumerate(seq[:cap]) if r['状态']=='成功' and r['耗时']<=timeout]
    stop=eligible[0]+1 if eligible else min(n,cap)
    try:res,trace=env['simulate'](list(seq),timeout,cap);assert eligible and res==seq[eligible[0]]['数据']
    except TimeoutError as exc:assert not eligible;trace=exc.args[0]
    assert len(trace)==stop and trace[-1][2]==sum(min(r['耗时'],timeout) for r in seq[:stop])
    checks+=1
def a(t,s,v=None):return {'耗时':t,'状态':s,**({'数据':v} if v is not None else {})}
def m(seq,t=3,c=3):return {'text':json.dumps(seq,ensure_ascii=False,separators=(',',':')),'timeout':t,'limit':c}
examples=[m([a(5,'超时'),a(2,'成功','雨')]),m([a(7,'成功','晚到'),a(3,'成功','边界')]),m([a(7,'成功','晚到')]),m([a(5,'超时'),a(1,'成功','晴')],3,1),m([a(0,'成功','零秒')]),m([a(0,'错误'),a(0,'超时')]),m([a(2,'成功','晴')],0),m([]),{'text':'不是 JSON','timeout':3,'limit':3},m([a(-1,'成功','无效')])]
student=d['lesson']['practice']['starter'].replace('end=x+25  # TODO: 使用虚拟结束时刻','end=30+400*b//scale').replace('\nexperiment(text,timeout,limit)','\nprint("我的虚拟重试观察器")\nexperiment(text,timeout,limit)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚拟重试观察器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert unrepaired!=run(ref,examples[0])
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u3-inherited-review/fixtures.json').read_text())['P3-U3-L03']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'timeout':int(c['args'][1]),'limit':int(c['args'][2])})
 if c['expected']=='ERROR:ValueError':assert '输入错误' in out
 else:assert '最终：'+c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'virtual transport checks',checks,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'virtualChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
