"""Actual Counter prototype; independently verify tokens and frequency."""
import json,subprocess,sys,itertools,collections,string,re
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
env={};exec(ref.rsplit('\nexperiment(text, mode)',1)[0],env)
punct=string.punctuation+'，。！？；：“”‘’、（）《》【】'
pattern=re.compile('^['+re.escape(punct)+']+|['+re.escape(punct)+']+$')
def independent(text,mode):
 out=[]
 for raw in re.findall(r'\S+',text):
  word=pattern.sub('',raw.lower())
  if not word:continue
  cleaned=''.join(ch for ch in word if ch not in punct)
  if mode=='char' and cleaned and re.fullmatch('[\u3400-\u9fff]+',cleaned):out+=list(cleaned)
  else:out.append(word)
 return out
checks=0
for n in range(5):
 for words in itertools.product(['Apple','apple!','orange','...','苹果','苹果！'],repeat=n):
  text=' '.join(words)
  for mode in ['space','char']:
   a=env['tokenize'](text,mode);b=independent(text,mode)
   assert a==b and sum(collections.Counter(a).values())==len(a)
   checks+=1
student=data['lesson']['practice']['starter'].replace('if False:  # TODO: 允许选择按汉字计数','if mode == "char":').replace('\nexperiment(text, mode)','\nprint("我的匿名词频工具")\nexperiment(text, mode)')
examples=[{'text':'苹果 苹果 橙子','mode':'space'},{'text':'苹果 苹果 橙子','mode':'char'},{'text':'!Apple, apple. ORANGE?','mode':'space'},{'text':'co-op co-op!','mode':'space'},{'text':'...','mode':'space'},{'text':'','mode':'space'},{'text':'苹果，橙子','mode':'char'},{'text':'A\na\tB b','mode':'space'},{'text':' '.join(['apple']*25),'mode':'space'},{'text':'apple','mode':'wrong'}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的匿名词频工具\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '词频：苹果:2, 橙子:1' in practice[0]['actual']
assert '词项总数：6，不同词项：4' in practice[1]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[1]);assert '词项总数：3，不同词项：2' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveModes':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
