"""Actual CPython run of only fixed repo-authored P2 candidate programs."""
import json,subprocess,sys
from pathlib import Path
p=Path(__file__).parent
data=json.loads((p/'fixtures.json').read_text())
ref=data['reference'];rows=[]
def run(src,inputs):
 pre='\n'.join(f'{k}={v!r}' for k,v in inputs.items())
 r=subprocess.run([sys.executable,'-I','-c',pre+'\n'+src],capture_output=True,text=True,timeout=3)
 assert r.returncode==0,r.stderr
 return r.stdout.rstrip('\n')
for i,g in enumerate(data['lesson']['gates']):
 wrong=0
 for c in g['cases']:
  r=run(ref,c['inputs']);neg=run(g['starter'],c['inputs']);assert r==c['output'],(i,c['inputs'],r,c['output']);wrong+=neg!=r
  rows.append({'gate':i+1,'inputs':c['inputs'],'actual':r,'wrongStarter':neg,'negativeDetected':neg!=r})
 assert wrong>=1
# Check that the first target is the explicit counterexample to "always faster".
first=run(ref,{'size':200,'target':1,'order':'ordered'})
assert '线性：1 | 检查 1 本' in first and '二分：1 | 检查 7 本' in first
# Independent authored practice example: label an experiment and vary size, target and order.
student=ref.replace('book_status = run_book_experiment','print("我的书架策略实验")\nbook_status = run_book_experiment')
practice=[]
for size in [20,200]:
 for target in [1,size,size+1]:
  inputs={'size':size,'target':target,'order':'ordered'}
  out=run(student,inputs);assert out.startswith('我的书架策略实验\n')
  assert out.endswith(run(ref,inputs))
  practice.append({'inputs':inputs,'actual':out})
reverse={'size':20,'target':1,'order':'reverse'}
out=run(student,reverse);assert '线性：20 | 检查 20 本' in out and '二分：书目未按升序排列' in out
practice.append({'inputs':reverse,'actual':out})
print('reference',len(rows),'correct; negatives by gate',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'practice',len(practice),'all Passed')
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'practice':practice},ensure_ascii=False,indent=2)+'\n')
