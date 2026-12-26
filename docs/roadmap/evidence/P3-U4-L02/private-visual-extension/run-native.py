"""Fictional local mail filter only, no actual mailbox or message access."""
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
env={};exec(ref.rsplit('\nexperiment(text,keyword,mode)',1)[0],env)
checks=0
options=list(itertools.product(['作业提醒','课程通知','作业课程'],[False,True]))
for n in range(5):
 for seq in itertools.product(options,repeat=n):
  values=[{'发件人':f'虚构{i}','主题':subject,'已读':read} for i,(subject,read) in enumerate(seq)]
  for keyword in ('作业','课程','无匹配'):
   for mode in ('全部','未读'):
    parsed=env['read_mails'](json.dumps(values,ensure_ascii=False),keyword,mode);assert parsed==values
    sel=env['select'](parsed,keyword,mode);assert sel==[r for r in values if keyword in r['主题'] and (mode=='全部' or not r['已读'])];checks+=1
def m(rows,keyword='作业',mode='全部'):return {'text':json.dumps(rows,ensure_ascii=False,separators=(',',':')),'keyword':keyword,'mode':mode}
def msg(sender,subject,read):return {'发件人':sender,'主题':subject,'已读':read}
a=msg('老师','作业提醒',False);b=msg('班长','课程通知',True);c=msg('同学','作业答案',False);e=msg('班长','作业通知',True)
examples=[m([a,b,c]),m([a,e],'作业','未读'),m([a,e],'作业','全部'),m([a,b],'课程','未读'),m([a,b],'无匹配','全部'),m([]),m([a],'','全部'),m([a],'作业','随便'),m([msg('虚构','作业',1)]),{'text':'不是 JSON','keyword':'作业','mode':'全部'}]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 显示未读标记','if not r["已读"]:print(f"DOT {x+27} 80 12")').replace('\nexperiment(text,keyword,mode)','\nprint("我的模拟邮件筛选器")\nexperiment(text,keyword,mode)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的模拟邮件筛选器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT' not in unrepaired and 'DOT' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u4-inherited-review/fixtures.json').read_text())['P3-U4-L02']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0],'keyword':c['args'][1],'mode':c['args'][2]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'fictional filter checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'selectionChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
