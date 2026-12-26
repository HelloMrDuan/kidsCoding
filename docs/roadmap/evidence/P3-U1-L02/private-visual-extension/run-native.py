"""Actual CSV quoting and Decimal formatting, old #270 fixtures retained."""
import json,subprocess,sys,itertools,csv,io
from decimal import Decimal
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
env={};exec(ref.rsplit('\nexperiment(item,amount,category)',1)[0],env)
checks=0
for item,amount,category in itertools.product(['示例','示例,甲','示例"甲"',' 记录 '],['0','12.5','30','-0.5','1.235','1.225','-0.005','10000'],['学习','假,类别','假"类"']):
 prepared=env['prepare'](item,amount,category);assert prepared==(item.strip(),Decimal(amount),category.strip())
 out=env['ledger_row'](*prepared);assert list(csv.reader(io.StringIO(out)))==[[item.strip(),f'{Decimal(amount):.2f}',category.strip()]];checks+=1
def m(item,amount,category):return {'item':item,'amount':amount,'category':category}
examples=[m('书,笔记本','30','学习'),m('早餐','12.5','饮食'),m('例"书"','1.235','假,类别'),m('示例','1.225','学习'),m('示例','-0.5','学习'),m('示例','-0.005','学习'),m('','10','饮食'),m('示例','abc','学习'),m('示例','NaN','学习'),m('示例','10001','学习')]
student=d['lesson']['practice']['starter'].replace('print("DOT 85 80 12")  # TODO: 标记金额字段','print("DOT 230 80 12")').replace('\nexperiment(item,amount,category)','\nprint("我的虚构记账表")\nexperiment(item,amount,category)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构记账表\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'DOT 85' in unrepaired
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-existing-reconciliation/fixtures.json').read_text())['main']['P3-U1-L02']['cases']
for c in old:
 out=run(ref,m(*c['args']))
 if c['expected']=='ERROR:ValueError':assert '错误' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'actual ledger roundtrips',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'roundtripChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
