import json,subprocess,sys
from pathlib import Path
data=json.loads(Path('fixtures.json').read_text());source=Path('independent-reference.py').read_text()
def run(src,fn,args):
 r=subprocess.run([sys.executable,'-I','-c',src+'\ntry:\n print('+fn+'(*'+repr(list(args))+'))\nexcept Exception as e:\n print("ERROR:"+type(e).__name__)'],capture_output=True,text=True,timeout=3)
 assert r.returncode==0,r.stderr
 return r.stdout[:-1] if r.stdout.endswith('\n') else r.stdout
rows=[]
for lesson,entry in data.items():
 for case in entry['cases']:
  actual=run(source,case['function'],case['args']);wrong=run(entry['startCode'],case['function'],case['args']);assert actual==case['expected'],(lesson,case,actual);assert wrong!=actual
  rows.append({'lesson':lesson,'function':case['function'],'args':case['args'],'expected':case['expected'],'actual':actual,'starterOutput':wrong})
print('Exact closed draft fixtures all pass',len(rows),'with independent references; all original starters fail.')
Path('native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'rows':rows,'independentReference':True,'formalRelease':False},ensure_ascii=False,indent=2)+'\n')
