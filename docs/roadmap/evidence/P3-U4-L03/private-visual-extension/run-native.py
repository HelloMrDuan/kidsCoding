"""Actual CSV to JSON batch conversion on synthetic rows, no file or account input."""
import json,subprocess,sys,itertools,csv,io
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
env={};exec(ref.rsplit('\nexperiment(text)',1)[0],env)
checks=0
opts=['A','0','','甲,乙','带"引号"']
for n in (1,2,3):
 for vals in itertools.product(opts,repeat=n*2):
  pairs=[vals[i:i+2] for i in range(0,len(vals),2)]
  f=io.StringIO();w=csv.writer(f,lineterminator='\n');w.writerow(['项目','说明']);w.writerows(pairs)
  table=f.getvalue();fields,result=env['read_table'](table);assert fields==['项目','说明'] and result==[dict(zip(fields,v)) for v in pairs]
  assert json.loads(env['encode'](result))==result;checks+=1
examples=[{'text':s} for s in ['项目,数值|跑步,30|游泳,10','项目,说明|A,"练习,测试"','项目,说明|A,','项目,数值|跑步','项目,数值|跑步,30,额外','项目,项目|A,B','项目,数值','', '项目,说明|A,"带""引号"""','项目,数值|A,007']]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 连接实际转换行','print(f"LINE 170 {y+15} 310 {y+15}")').replace('\nexperiment(text)','\nprint("我的表格转换器")\nexperiment(text)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的表格转换器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'LINE' not in unrepaired and 'LINE' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u4-inherited-review/fixtures.json').read_text())['P3-U4-L03']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0].replace('\n','|')})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'batch roundtrips',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'batchChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
