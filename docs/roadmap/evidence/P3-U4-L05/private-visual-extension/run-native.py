"""Deterministic fictional clock and reminder selection; no actual scheduling."""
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
env={};exec(ref.rsplit('\nexperiment(text,now)',1)[0],env)
checks=0
for now in range(1440):
 time=f'{now//60:02}:{now%60:02}';assert env['minutes'](time)==now
 times=[0,1,60,480,570,1439,now]
 logs=[{'时间':f'{t//60:02}:{t%60:02}','内容':'虚构'} for t in times]
 assert env['due_flags'](logs,now)==[t<=now for t in times];checks+=len(times)
assert all(env['minutes'](t) is None for t in ['24:00','08:60','8:00','00:0','ab:cd'])
def r(t,content):return {'时间':t,'内容':content}
a=r('08:00','背单词');b=r('09:30','练琴');c=r('10:00','喝水')
def m(rows,now='09:30'):return {'text':json.dumps(rows,ensure_ascii=False,separators=(',',':')),'now':now}
examples=[m([a,b,c]),m([a,b,c],'07:00'),m([a,b,c],'08:00'),m([a,b,c],'23:59'),m([r('00:00','虚构')],'00:00'),m([]),m([a],'25:00'),m([r('08:60','虚构')]),m([{'时间':'08:00'}]),{'text':'不是 JSON','now':'09:30'}]
student=d['lesson']['practice']['starter'].replace('print(f"DOT {x(minutes(r[\'时间\']))} {y} 6")  # TODO: 标出到期','print(f"DOT {x(minutes(r[\'时间\']))} {y} {12 if flag else 6}")').replace('\nexperiment(text,now)','\nprint("我的虚拟提醒清单")\nexperiment(text,now)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚拟提醒清单\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert unrepaired!=run(ref,examples[0])
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u4-inherited-review/fixtures.json').read_text())['P3-U4-L05']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'now':c['args'][1]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'virtual minute checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'minuteChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
