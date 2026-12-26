"""Real local task and virtual reminder reports; no scheduling actions."""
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
env={};exec(ref.rsplit('\nexperiment(tasks,day,reminders,now)',1)[0],env)
checks=0
opts=list(itertools.product(['周一','周二','周三'],[False,True]))
rs=[{'时间':f'{m//60:02}:{m%60:02}','内容':'虚构'} for m in (0,480,570,1439)]
for n in range(4):
 for seq in itertools.product(opts,repeat=n):
  tasks=[{'任务':f'示例{i}','星期':day,'完成':done} for i,(day,done) in enumerate(seq)]
  for day in env['DAYS']:
   for now in (0,479,480,570,1439):
    v=f'{now//60:02}:{now%60:02}'
    parsed,rem,current=env['read'](json.dumps(tasks,ensure_ascii=False),day,json.dumps(rs,ensure_ascii=False),v);assert parsed==tasks and rem==rs and current==now
    assert env['select_tasks'](parsed,day)==[r for r in tasks if r['星期']==day]
    assert env['due_flags'](rem,current)==[m<=now for m in (0,480,570,1439)];checks+=1
def t(name,day,done):return {'任务':name,'星期':day,'完成':done}
def r(time,content):return {'时间':time,'内容':content}
a=t('数学作业','周一',False);b=t('读英语','周一',True);c=t('跑步','周二',False);ra=r('08:00','背单词');rb=r('09:30','练琴');rc=r('10:00','喝水')
def m(tasks,day,reminders,now):return {'tasks':json.dumps(tasks,ensure_ascii=False,separators=(',',':')),'day':day,'reminders':json.dumps(reminders,ensure_ascii=False,separators=(',',':')),'now':now}
examples=[m([a,b,c],'周一',[ra,rb,rc],'09:30'),m([a,b,c],'周二',[ra,rb,rc],'09:30'),m([a,b,c],'周三',[ra],'07:00'),m([a,b],'周一',[ra],'08:00'),m([],'周日',[],'00:00'),m([a],'周八',[ra],'09:30'),m([a],'周一',[ra],'25:00'),m([t('虚构','周一',1)],'周一',[ra],'08:00'),m([a],'周一',[r('08:60','虚构')],'10:00'),m([a],'周一',[r('23:59','虚构')],'23:59')]
student=d['lesson']['practice']['starter'].replace('    pass  # TODO: 绘制实际任务与时间图','    draw(chosen,rs,flags,current)').replace('\nexperiment(tasks,day,reminders,now)','\nprint("我的虚构效率报告")\nexperiment(tasks,day,reminders,now)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构效率报告\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'POLYGON' not in unrepaired and 'POLYGON' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u4-inherited-review/fixtures.json').read_text())['P3-U4-L06']['cases']
for c in old:
 a0,b0,c0,d0=c['args'];out=run(ref,{'tasks':a0,'day':b0,'reminders':c0,'now':d0})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out,(out,c['expected'])
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'local task/time comparisons',checks,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'reportChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
