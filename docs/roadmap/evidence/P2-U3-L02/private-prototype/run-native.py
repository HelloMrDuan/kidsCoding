"""Actual recursive Hanoi and independent legal-step simulator."""
import json,subprocess,sys,itertools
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
env={};exec(ref.rsplit('\nexperiment(n,frame)',1)[0],env)
steps=0;frames_total=0
for n in range(6):
 for src,dst,aux in itertools.permutations('ABC'):
  moves=env['hanoi'](n,src,dst,aux)
  assert len(moves)==2**n-1
  pegs={p:list(range(n,0,-1)) if p==src else [] for p in 'ABC'}
  for disk,a,b in moves:
   assert a!=b and pegs[a] and pegs[a][-1]==disk and (not pegs[b] or pegs[b][-1]>disk)
   pegs[a].pop();pegs[b].append(disk);steps+=1
   assert sorted(sum(pegs.values(),[]))==list(range(1,n+1))
  assert pegs[dst]==list(range(n,0,-1)) and all(not pegs[x] for x in pegs if x!=dst)
  if src=='A' and dst=='C':
   valid,frames,reason=env['validate'](n,moves)
   assert valid and len(frames)==2**n and frames[-1]==pegs
   frames_total+=len(frames)
   for f in frames:
    assert sorted(sum(f.values(),[]))==list(range(1,n+1)) and all(st==sorted(st,reverse=True) for st in f.values())
assert not env['validate'](3,[(3,'A','C')])[0]
assert not env['validate'](2,[(1,'A','C'),(2,'A','C')])[0]
student=data['lesson']['practice']['starter'].replace('chosen=0  # TODO: 使用实际选择的帧号','chosen=frame').replace('\nexperiment(n,frame)','\nprint("我的汉诺塔实验")\nexperiment(n,frame)')
examples=[{'n':3,'frame':0},{'n':3,'frame':1},{'n':3,'frame':4},{'n':3,'frame':7},{'n':4,'frame':15},{'n':5,'frame':31},{'n':0,'frame':0},{'n':1,'frame':1},{'n':3,'frame':8},{'n':6,'frame':0}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的汉诺塔实验\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '计划步数：7' in practice[3]['actual'] and '计划步数：15' in practice[4]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[1]);assert '帧 0/7' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'actual legal moves',steps,'frames',frames_total,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'actualLegalMoves':steps,'actualFrames':frames_total,'invalidMoveChecks':2,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
