"""Only fixed repo-authored prototype code, no user programs or production data."""
import json,subprocess,sys,itertools,math
from pathlib import Path
p=Path(__file__).parent
data=json.loads((p/'fixtures.json').read_text())
ref=data['reference']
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
 assert any(r['negativeDetected'] and r['gate']==i+1 for r in rows)
# Exhaustively verify actual function semantics independently from printed outputs.
env={}
exec(ref.rsplit('investigate(labels, clue, mode)',1)[0],env)
checks=0
for universe,targets in [([-1,0,2],[-2,-1,0,1,2,3]),(['ant','bee','cat'],['','ant','bee','car','cat','z'])]:
 for n in range(7):
  for items in itertools.combinations_with_replacement(universe,n):
   for target in targets:
    a=list(items);old=a.copy()
    expected=a.index(target) if target in a else -1
    for algo in ['linear_search','binary_search']:
     visits=[]
     assert env[algo](a,target,visits)==expected,(algo,a,target,expected)
     assert a==old
     assert all(0<=i<len(a) for i in visits)
     if algo=='linear_search': assert len(visits)==(expected+1 if expected>=0 else len(a))
     else: assert len(visits)<=(math.floor(math.log2(len(a)))+1 if a else 0)
    checks+=1
student=data['lesson']['practice']['starter'].replace('elif mode == "todo-words":','elif mode == "words":').replace('investigate(labels, clue, mode)\n' if False else '\ninvestigate(labels, clue, mode)','\nprint("我的线索搜寻任务")\ninvestigate(labels, clue, mode)')
examples=[
 {'labels':['2','5','5','5','9','12'],'clue':'5','mode':'number'},
 {'labels':['2','5','5','5','9','12'],'clue':'6','mode':'number'},
 {'labels':['ant','bee','bee','cat','dog'],'clue':'bee','mode':'words'},
 {'labels':['ant','bee','bee','cat','dog'],'clue':'fox','mode':'words'},
 {'labels':['ant','cat','bee'],'clue':'bee','mode':'words'},
 {'labels':[],'clue':'2','mode':'number'},
 {'labels':['1','oops'],'clue':'2','mode':'number'},
]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的线索搜寻任务\n'+run(ref,c)
 practice.append({'inputs':c,'actual':out})
assert '索引 1' in practice[0]['actual'] and '索引 -1' in practice[1]['actual']
assert '索引 1' in practice[2]['actual'] and '索引 -1' in practice[3]['actual']
assert '先按同一规则升序' in practice[4]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[2]);assert unrepaired=='请选择 number 或 words'
receipt={'pythonVersion':sys.version,'cases':rows,'exhaustiveFirstIndexPairs':checks,'practice':practice,'practiceUnrepaired':unrepaired}
(p/'native-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
print('reference',len(rows),'correct; negative counts',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive lists/targets',checks,'practice',len(practice),'all passed')
