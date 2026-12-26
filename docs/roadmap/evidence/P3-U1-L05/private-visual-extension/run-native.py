"""Real whole-table CSV cleaning/roundtrip preserving old #280 fixtures."""
import json,subprocess,sys,itertools,io,csv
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
env={};exec(ref.rsplit('\nexperiment(text,fill)',1)[0],env)
checks=0
for n in range(1,4):
 for vals in itertools.product(['',' ',' 5 ','A','A,B'],repeat=n*2):
  rows0=[{'项目':vals[i],'说明':vals[i+1]} for i in range(0,len(vals),2)]
  for fill in ('0','未知'):
   actual=env['clean'](rows0,['项目','说明'],fill);expected=[{k:v.strip() or fill for k,v in r.items()} for r in rows0];assert actual==expected
   fn,parsed=env['read_table'](env['write'](['项目','说明'],actual));assert fn==['项目','说明'] and parsed==expected
   checks+=1
def m(text,fill='0'):return {'text':text,'fill':fill}
examples=[m('姓名,分数|小雨,90|乐乐,|阿星,85'),m('姓名,城市,分数|小雨,,90|乐乐,北京,','未知'),m('项目,说明|A,"示例,测试"|B,'),m('项目,说明|A,  |B,  内容 '),m('项目,数值|A,3'),m('项目,数值|A'),m('项目,数值|A,1,额外'),m('项目,项目|A,B'),m('项目,数值|A,1',''),m('')]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 标记变化行','if a!=b:print(f"DOT 240 {y+15} 8")').replace('\nexperiment(text,fill)','\nprint("我的虚构数据清洗器")\nexperiment(text,fill)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构数据清洗器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT' not in unrepaired and 'DOT' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-existing-reconciliation/fixtures.json').read_text())['l05']['cases']
for c in old:
 out=run(ref,m(c['args'][0].replace('\n','|'),c['args'][1]))
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'whole CSV roundtrips',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'wholeTableChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
