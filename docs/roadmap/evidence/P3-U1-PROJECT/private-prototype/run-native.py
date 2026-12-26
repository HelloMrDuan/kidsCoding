"""Actual temporary CSV and JSON reports verified by independent aggregate and readback."""
import json,subprocess,sys,itertools,tempfile,csv,collections
from pathlib import Path
p=Path(__file__).parent;data=json.loads((p/'fixtures.json').read_text());ref=data['reference']
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=5)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
rows=[]
for i,g in enumerate(data['lesson']['gates']):
 for c in g['cases']:
  out=run(ref,c['inputs']);wrong=run(g['starter'],c['inputs'])
  assert out==c['output'],(i,c,out)
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':out,'wrongStarter':wrong,'negativeDetected':wrong!=out})
 assert any(r['negativeDetected'] for r in rows if r['gate']==i+1)
env={};exec(ref.rsplit('\nexperiment(log_text,selected,label)',1)[0],env)
options=[('D1','Math','1'),('D2','Math','180'),('D2','Read','2'),('D1','Code','3'),('D1','Read','0'),('D2','Math','181'),('D1','XX','20'),('D0','Read','2'),('D2','Math','')]
combos=0
for n in range(4):
 for values in itertools.product(options,repeat=n):
  with tempfile.TemporaryDirectory(prefix='kc-independent-week-') as tmp:
   path=Path(tmp);inp=path/'study.csv';outcsv=path/'totals.csv';outjson=path/'summary.json'
   with inp.open('w',encoding='utf-8',newline='') as f:
    w=csv.writer(f,lineterminator='\n');w.writerow(['day','subject','minutes']);w.writerows(values)
   for selected in ('ALL','D1','D2','D7'):
    expected=collections.Counter();valid=invalid=other=0
    for day,subject,raw in values:
     if day not in ['D'+str(i) for i in range(1,8)] or subject not in ('Math','Read','Code') or not raw.isdigit() or not 1<=int(raw)<=180:invalid+=1;continue
     if selected!='ALL' and day!=selected:other+=1;continue
     expected[subject]+=int(raw);valid+=1
    result,error=env['read_log'](inp,selected);assert not error
    assert result=={'totals':dict(expected),'valid':valid,'invalid':invalid,'other':other,'minutes':sum(expected.values())}
    env['save_reports'](outcsv,outjson,result)
    assert outcsv.is_file() and outjson.is_file() and outcsv.stat().st_size>0 and outjson.stat().st_size>0
    assert json.loads(outjson.read_text())==result
    with outcsv.open() as f:assert {r['subject']:int(r['minutes']) for r in csv.DictReader(f)}==dict(expected)
    assert env['read_reports'](outcsv,outjson)==(dict(expected),result)
    combos+=1
  assert not path.exists()
assert env['clean_label']('  个人 / 记录:*? ')=='个人__记录' and env['clean_label']('///') is None
def make(rows,selected='ALL',label='我的 周报'):return {'log_text':'|'.join(['day,subject,minutes',*rows]),'selected':selected,'label':label}
demo=['D1,Math,20','D1,Read,15','D2,Math,10','D2,Code,25','D3,Read,abc']
examples=[make(demo),make(demo,'D1'),make(demo,'D2'),make(demo,'D7'),make([]),make(demo,'D0'),make(demo,'ALL','///'),make(['D1,Math,1','D1,Math,180'],'D1'),make(['D2,Read,','D3,Code,10','D8,Code,33']),{'log_text':'x,y|D1,Math,20','selected':'ALL','label':'我的报告'}]
student=data['lesson']['practice']['starter'].replace('name=clean_label("默认报告")  # TODO: 使用自己的展示名称','name=clean_label(label)').replace('\nexperiment(log_text,selected,label)','\nprint("我的周学习统计")\nexperiment(log_text,selected,label)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的周学习统计\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(data['lesson']['practice']['starter'],examples[0]);assert '默认报告' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'real two-format file roundtrips',combos,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'realFileRoundtrips':combos,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
