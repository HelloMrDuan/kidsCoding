"""Real CSV text/filelike roundtrip, preserves historical diary fixtures."""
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
env={};exec(ref.rsplit('\nexperiment(text,date)',1)[0],env)
checks=0
for mood,story in itertools.product(['开心','平静','假,值','含"引号"',''],repeat=2):
 record={'日期':'2026-10-01','心情':mood,'日记':story}
 actual=env['write_diary'](record);assert list(csv.DictReader(io.StringIO(actual)))==[record];checks+=1
sample='日期,心情,日记|2026-10-01,开心,今天学会了CSV|2026-10-02,平静,"复习了昨天的笔记, 还画了图"'
def m(text,date='2026-10-01'):return {'text':text,'date':date}
examples=[m(sample,'2026-10-02'),m(sample),m(sample,'2026-10-03'),m('日期,心情,日记|2026-10-01,开心,"虚构,逗号"'),m('日期,心情,日记|2026-10-01,平静,"示例""引号"""'),m(''),m('日期,心情,日记'),m('日期,心情,日记|2026-10-01,开心'),m('日期,心情,日记|2026-10-01,开心,'),m('日期,心情,日记|2026-10-01,开心,虚构|2026-10-01,平静,重复')]
student=d['lesson']['practice']['starter'].replace('pass  # TODO: 连接选中日期','if i==idx:print(f"DOT 15 {y+17} 10");print(f"LINE 210 {y+17} 290 180")').replace('\nexperiment(text,date)','\nprint("我的虚构日记观察器")\nexperiment(text,date)')
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的虚构日记观察器\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
unrepaired=run(d['lesson']['practice']['starter'],examples[0]);assert 'LINE' not in unrepaired and 'LINE' in practice[0]['actual']
old=json.loads(Path('/workspace/scratch/a834919e6bbe/p3-existing-reconciliation/fixtures.json').read_text())['main']['P3-U1-L01']['cases']
for c in old:
 out=run(ref,m(c['args'][0].replace('\n','|'),c['args'][1]))
 if c['expected']=='ERROR:ValueError':assert '错误' in out or '找不到' in out
 else:assert c['expected'] in out
print('native gates',len(rows),'negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'CSV quote roundtrip checks',checks,'legacy fixtures',len(old),'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'roundtripChecks':checks,'legacyFixtures':len(old),'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,d['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
