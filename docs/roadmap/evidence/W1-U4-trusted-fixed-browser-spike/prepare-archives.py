from pathlib import Path
import zipfile, json, hashlib, subprocess, os
root=Path(__file__).resolve().parent;out=root/'reopened';out.mkdir(exist_ok=True);manifest=json.loads((root/'git-receipt.json').read_text())
rows=[]
for i,r in enumerate(manifest['records']):
 for kind,key in [('lesson','lessonArchive'),('project','projectArchive')]:
  a=r[key];p=root/'archives'/a['file'];assert hashlib.sha256(p.read_bytes()).hexdigest()==a['sha256'];dest=out/(kind+'-'+str(i));dest.mkdir(exist_ok=True)
  with zipfile.ZipFile(p) as z:
   assert set(z.namelist())=={'index.html','game.mjs','game.test.mjs','CHANGELOG.md'}
   for f in z.namelist():(dest/f).write_bytes(z.read(f))
  test=subprocess.run(['node','--test','--test-reporter=tap','game.test.mjs'],cwd=dest,text=True,capture_output=True,timeout=10,env={'PATH':os.environ['PATH'],'LANG':'C.UTF-8'});assert test.returncode==0 and '# tests 4' in test.stdout and '# fail 0' in test.stdout
  rows.append({'theme':r['theme'],'archive':p.name,'sha256':a['sha256'],'reopenedTests':4,'exitCode':test.returncode})
(root/'archive-reopen-receipt.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n');print('verified',len(rows),'archives; tests',4*len(rows))
