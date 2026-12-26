"""Actual Python logging to memory using fabricated timestamps and records."""
import json,subprocess,sys,itertools,logging
from pathlib import Path
p=Path(__file__).parent;d=json.loads((p/'fixtures.json').read_text());ref=d['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items());r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=5)
 assert r.returncode==0,r.stderr;return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(d['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs']);assert out==c['output'],(i,c,out,c['output']);rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(text,level)',1)[0],env)
checks=0
for n in range(5):
 for levels in itertools.product(['INFO','WARNING','ERROR'],repeat=n):
  logs=[{'时间':f'虚构{i}','级别':level,'消息':f'事件{i}'} for i,level in enumerate(levels)]
  for l in ['全部','INFO','WARNING','ERROR']:
   parsed=env['read_logs'](json.dumps(logs,ensure_ascii=False),l);assert parsed==logs
   sel=env['select'](parsed,l);expected=[r for r in logs if l=='全部' or r['级别']==l];assert sel==expected
   assert env['record'](sel)=='\n'.join(f"[{r['时间']}] {r['级别']}: {r['消息']}" for r in expected);checks+=1
def r(time,level,msg):return {'时间':time,'级别':level,'消息':msg}
a=r('2026-10-30 10:00','INFO','程序启动');b=r('2026-10-30 10:01','WARNING','磁盘空间不足');c=r('2026-10-30 10:02','ERROR','保存失败')
def m(rows,level='全部'):return {'text':json.dumps(rows,ensure_ascii=False,separators=(',',':')),'level':level}
examples=[m([a,b,c]),m([a,b,c],'INFO'),m([a,b,c],'WARNING'),m([a,b,c],'ERROR'),m([a,a,b]),m([a],'ERROR'),m([]),m([a],'DEBUG'),m([r('虚构','DEBUG','无效')]),{'text':'不是 JSON','level':'INFO'}]
student=d['lesson']['practice']['starter'].replace('y=200  # TODO: 依据真实计数','y=280-200*n//peak').replace('\nexperiment(text,level)','\nprint("我的虚构日志工具")\nexperiment(text,level)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构日志工具\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert unrepaired!=run(ref,examples[0])
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u4-inherited-review/fixtures.json').read_text())['P3-U4-L04']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'level':c['args'][1]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'memory logging checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'memoryLoggingChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
