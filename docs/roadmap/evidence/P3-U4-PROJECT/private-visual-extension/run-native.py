"""Real local synthetic report with temporary CSV + JSON roundtrip. No service IO."""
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
env={};exec(ref.rsplit('\nexperiment(tasks,mail,reminders,day,keyword,now)',1)[0],env)
checks=roundtrips=0
for taskflags in itertools.product([False,True],repeat=3):
 tasks=[{'任务':f'虚构{i}','星期':day,'完成':done} for i,(day,done) in enumerate(zip(['周一','周二','周一'],taskflags))]
 for mailflags in itertools.product([False,True],repeat=3):
  mails=[{'发件人':f'虚构{i}','主题':subject,'已读':read} for i,(subject,read) in enumerate(zip(['作业','作业通知','课程'],mailflags))]
  reminders=[{'时间':f'{m//60:02}:{m%60:02}','内容':'虚构'} for m in [0,480,570]]
  for day,keyword,current in itertools.product(['周一','周二','周三'],['作业','课程','无'],[0,479,480,570,1439]):
   t0,m0,r0,counts=env['summarize'](tasks,mails,reminders,current,day,keyword)
   assert t0==[r for r in tasks if r['星期']==day] and m0==[r for r in mails if keyword in r['主题'] and not r['已读']]
   assert r0==[r for i,r in enumerate(reminders) if [0,480,570][i]<=current]
   assert counts=={'任务':len(t0),'完成':sum(r['完成'] for r in t0),'到期':len(r0),'未读':len(m0)}
   assert env['roundtrip'](counts)
   checks+=1;roundtrips+=1
def t(name,day,done):return {'任务':name,'星期':day,'完成':done}
def mail(sender,subject,read):return {'发件人':sender,'主题':subject,'已读':read}
def r(time,content):return {'时间':time,'内容':content}
ts=[t('示例作业','周一',False),t('示例阅读','周一',True),t('示例运动','周二',False)]
ms=[mail('假A','作业提醒',False),mail('假B','作业反馈',True),mail('假C','课程通知',False)]
rs=[r('08:00','示例阅读'),r('09:30','示例运动'),r('10:00','示例休息')]
def m(tasks=ts,mails=ms,reminders=rs,day='周一',keyword='作业',now='09:30'):
 return {'tasks':json.dumps(tasks,ensure_ascii=False,separators=(',',':')),'mail':json.dumps(mails,ensure_ascii=False,separators=(',',':')),'reminders':json.dumps(reminders,ensure_ascii=False,separators=(',',':')),'day':day,'keyword':keyword,'now':now}
examples=[m(),m(day='周二'),m(keyword='课程'),m(now='07:00'),m(now='08:00'),m([],[],[]),m(day='周八'),m(now='25:00'),m(keyword=''),m(mails=[mail('假A','作业',1)])]
student=d['lesson']['practice']['starter'].replace('y=200  # TODO: 依据真实汇总','y=280-200*n//peak').replace('\nexperiment(tasks,mail,reminders,day,keyword,now)','\nprint("我的虚构效率项目")\nexperiment(tasks,mail,reminders,day,keyword,now)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构效率项目\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert unrepaired!=run(ref,examples[0])
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent reports',checks,'real temp CSV/JSON roundtrips',roundtrips,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'reportChecks':checks,'temporaryRoundtrips':roundtrips,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
