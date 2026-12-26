"""Actual integer parser and expected error boundary tests."""
import json,subprocess,sys
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=3)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs'])
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(raw_score,signed)',1)[0],env)
checks=0
for n in range(-1002,1003):
 for signed in (False,True):
  good=-1000<=n<=1000 and (signed or n>=0)
  try:
   value=env['parse_int'](str(n),signed)
   assert good and type(value) is int and value==n
  except ValueError:assert not good
  checks+=1
for text in ['','abc','--1','+-1','0.0','1e2','１２','1_2','9'*100,'  ','+','-']:
 for signed in (False,True):
  try:env['parse_int'](text,signed)
  except ValueError:pass
  else:raise AssertionError(text)
  checks+=1
assert env['parse_int']('  +7  ',True)==7 and env['parse_int']('-0',True)==0
try:env['safe_parse']('7',True,env['programming_error'])
except RuntimeError:pass
else:raise AssertionError('RuntimeError swallowed')
student=data['lesson']['practice']['starter'].replace('enabled=False  # TODO: 根据输入开关支持有符号整数','enabled=bool(signed)').replace('\nexperiment(raw_score,signed)','\nprint("我的输入校验器")\nexperiment(raw_score,signed)')
examples=[{'raw_score':'+7','signed':1},{'raw_score':'-7','signed':1},{'raw_score':'+7','signed':0},{'raw_score':'--7','signed':1},{'raw_score':'  ','signed':1},{'raw_score':'0','signed':0},{'raw_score':'-1000','signed':1},{'raw_score':'1001','signed':1},{'raw_score':'  +42  ','signed':1},{'raw_score':'abc','signed':1}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的输入校验器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '当前结果：成功 int 7' in practice[0]['actual'] and '当前结果：输入错误' in practice[2]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '当前结果：输入错误' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'boundary and malformed',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'boundaryCases':checks,'runtimeErrorPropagation':True,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
