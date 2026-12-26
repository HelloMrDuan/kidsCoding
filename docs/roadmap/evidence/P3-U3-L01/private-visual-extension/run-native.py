"""Actual local HTTP response parser, no networking. Historic six fixtures preserved."""
import json,subprocess,sys,itertools
from pathlib import Path
p=Path(__file__).parent;d=json.loads((p/'fixtures.json').read_text());ref=d['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items());r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=5)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(d['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs']);assert out==c['output'],(i,c,out,c['output']);rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(raw,query)',1)[0],env)
checks=0
for code,status in [('200','OK'),('404','Not Found'),('503','Unavailable')]:
 for key in ['Content-Type','content-type','X-TEST']:
  for value in ['text/plain','application/json','x:y']:
   for body in ['','a','a\nb','{"虚构":"天气"}']:
    text=f'HTTP/1.1 {code} {status}\r\n{key}: {value}\r\n\r\n{body}'
    r=env['parse_response'](text);assert r==(code,status,{key.lower():value},body)
    assert env['lookup'](r,'状态码')==code and env['lookup'](r,'状态文本')==status and env['lookup'](r,'正文')==body
    for q in [key,key.upper(),key.lower()]:assert env['lookup'](r,q)==value
    assert env['lookup'](r,'X-Missing') is None;checks+=1
ok='HTTP/1.1 200 OK|Content-Type: application/json||{"天气": "晴"}'
examples=[{'raw':r,'query':q} for r,q in [(ok,'正文'),(ok,'Content-Type'),(ok,'状态码'),('HTTP/1.1 404 Not Found||找不到','状态文本'),('HTTP/1.1 204 No Content||','正文'),('HTTP/1.1 200 OK||第一行|第二行','正文'),(ok,'X-Missing'),('不是 HTTP','状态码'),('HTTP/1.1 200 OK|bad||X','正文'),(ok,'')]]
student=d['lesson']['practice']['starter'].replace('marker=0  # TODO: 根据真实查询位置','marker=0 if query.strip() in ("状态码","状态文本") else 2 if query.strip()=="正文" else 1').replace('\nexperiment(raw,query)','\nprint("我的响应观察器")\nexperiment(raw,query)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的响应观察器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT 85 80 12' in unrepaired and 'DOT 375 80 12' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u3-inherited-review/fixtures.json').read_text())['P3-U3-L01']['cases']
for c in old:
 out=run(ref,{'raw':c['args'][0].replace('\n','|'),'query':c['args'][1]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert out.split('查询结果：\n')[1].split('\n从左到右')[0]==c['expected']
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'independent local response combinations',checks,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'responseChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
