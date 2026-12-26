"""Simplified toy rules only. Local prefix decisions, no actual access."""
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
env={};exec(ref.rsplit('\nexperiment(text,path,agent)',1)[0],env)
checks=0
options=list(itertools.product(['allow','disallow'],['/a','/a/b','/x']))
for n in range(4):
 for rules in itertools.product(options,repeat=n):
  groups={'*':list(rules),'toy':[('disallow','/x')]}
  for agent in ('toy','OTHER','*'):
   for path in ('/a','/a/b','/a/b/c','/x','/none'):
    group,matches,chosen,allowed=env['decide'](groups,path,agent)
    target=groups.get(agent.lower(),groups.get('*',[]))
    expected=[r for r in target if path.startswith(r[1])]
    if not expected:assert chosen is None and allowed
    else:
     longest=max(len(p) for rule,p in expected);tie=[r for r in expected if len(r[1])==longest]
     assert chosen in tie and allowed==any(rule=='allow' for rule,p in tie)
    assert matches==expected;checks+=1
def m(text,path,agent='*'):return {'text':text,'path':path,'agent':agent}
s='User-agent: *|Disallow: /private/|Allow: /private/public/'
g='User-agent: 小爬虫|Disallow: /a/||User-agent: *|Disallow: /b/'
examples=[m(s,'/private/public/page'),m(s,'/private/data'),m(s,'/public/page'),m(g,'/b/page','小爬虫'),m(g,'/a/page','小爬虫'),m(g,'/b/page','其他'),m('User-agent: *|Allow: /a/|Disallow: /a/deep/','/a/deep/x'),m('User-agent: *|Allow: /a/|Disallow: /a/','/a/x'),m('User-agent: *|Disallow:','/a'),m(s,'private/data')]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 标记生效规则','if chosen==(rule,p):print(f"DOT {x+15} 35 10")').replace('\nexperiment(text,path,agent)','\nprint("我的本地规则观察器")\nexperiment(text,path,agent)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的本地规则观察器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT' not in unrepaired and 'DOT' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-u3-inherited-review/fixtures.json').read_text())['P3-U3-L05']['cases']
for c in old:
 out=run(ref,{'text':c['args'][0].replace('\n','|'),'path':c['args'][1],'agent':c['args'][2]})
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert '结果：'+c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'toy rule checks',checks,'old fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'ruleChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
