import os, json, subprocess, tempfile, pathlib, zipfile, hashlib, shutil
ROOT=pathlib.Path(__file__).resolve().parent; ART=ROOT/'archives';ART.mkdir(exist_ok=True)
ENV={'PATH':os.environ['PATH'],'LANG':'C.UTF-8','GIT_CONFIG_NOSYSTEM':'1','GIT_CONFIG_GLOBAL':'/dev/null','GIT_AUTHOR_NAME':'Virtual Learner A','GIT_AUTHOR_EMAIL':'learner-a@example.invalid','GIT_COMMITTER_NAME':'Virtual Learner A','GIT_COMMITTER_EMAIL':'learner-a@example.invalid','GIT_AUTHOR_DATE':'2026-01-01T00:00:00Z','GIT_COMMITTER_DATE':'2026-01-01T00:00:00Z'}
def run(cwd,args,ok=True,author=None):
 e=ENV.copy()
 if author:e['GIT_AUTHOR_NAME']=e['GIT_COMMITTER_NAME']=author;e['GIT_AUTHOR_EMAIL']=e['GIT_COMMITTER_EMAIL']='learner-b@example.invalid'
 r=subprocess.run(args,cwd=cwd,env=e,text=True,capture_output=True,timeout=20)
 if ok:assert r.returncode==0,(args,r.stdout,r.stderr)
 return r
def git(cwd,*args,ok=True,author=None):return run(cwd,['git','-c','core.hooksPath=/dev/null',*args],ok,author)
def commit(cwd,message,author=None):
 git(cwd,'add','.');git(cwd,'commit','-m',message,author=author)
 return git(cwd,'rev-parse','HEAD').stdout.strip()
def source(title,wrong=False):
 return 'export const title='+json.dumps(title,ensure_ascii=False)+';\nexport function score(n){return '+('n-1' if wrong else 'Math.max(0,n)')+'}\nexport function move(x,dx){return Math.max(0,Math.min(10,x+dx))}\n'
def tests(add=False):
 return """import test from 'node:test';import assert from 'node:assert/strict';import {score,move,title} from './game.mjs';
test('score positive',()=>assert.equal(score(5),5));test('left and right bounds',()=>{assert.equal(move(0,-3),0);assert.equal(move(9,8),10)});test('combined theme',()=>assert.ok(title.length>0));
"""+("test('score lower boundary',()=>assert.equal(score(-1),0));\n" if add else "")
def write_project(cwd,title,extra=False):
 html="""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self' 'nonce-fixedgit';style-src 'unsafe-inline';connect-src 'none';form-action 'none';base-uri 'none'"><title>虚构游戏预演</title><style>body{font:16px Arial;margin:16px}button{min-height:44px;margin:4px}</style></head><body><h1 id="title"></h1><p id="position">0</p><p id="score">0</p><button id="move">移动</button><button id="point">加分</button>"""+('<button id="reset">重来</button>' if extra else '')+"""<script type="module" nonce="fixedgit">import {title,score,move} from "./game.mjs";let x=0,p=0;document.getElementById("title").textContent=title;function render(){document.getElementById("position").textContent=x;document.getElementById("score").textContent=p}document.getElementById("move").onclick=()=>{x=move(x,3);render()};document.getElementById("point").onclick=()=>{p=score(p+1);render()};"""+('document.getElementById("reset").onclick=()=>{x=0;p=0;render()};' if extra else '')+"</script></body></html>"
 (cwd/'index.html').write_text(html)
 (cwd/'CHANGELOG.md').write_text('# 虚构联合项目\n- 加入移动边界测试\n- 解决模拟分支冲突\n- 修复得分与回归测试\n- 仅供离线预览，未公开发布\n')
def archive(cwd,name):
 dest=ART/(name+'.zip');files=['index.html','game.mjs','game.test.mjs','CHANGELOG.md']
 with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as z:
  for f in files:z.write(cwd/f,f)
 with zipfile.ZipFile(dest) as z:
  assert set(z.namelist())==set(files)
  for f in files:assert z.read(f)==(cwd/f).read_bytes()
 return {'file':dest.name,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'members':files}
records=[]
for i,name in enumerate(['星空','树叶','地图','山峰','风车','纸船','彩虹','图书','水滴','种子']):
 with tempfile.TemporaryDirectory(prefix='kc-fictional-git-') as tmp:
  cwd=pathlib.Path(tmp);git(cwd,'init','-b','main');assert not git(cwd,'remote').stdout.strip()
  (cwd/'README.md').write_text('虚构队友协作练习：'+name+'\n');one=commit(cwd,'建立虚构项目')
  (cwd/'game.mjs').write_text(source(name));two=commit(cwd,'增加角色移动和积分')
  (cwd/'game.test.mjs').write_text(tests());three=commit(cwd,'补充固定测试')
  assert int(git(cwd,'rev-list','--count','HEAD').stdout)==3;diff=git(cwd,'diff',one,two,'--','game.mjs').stdout;assert 'move' in diff and 'score' in diff
  # Real local conflict in disposable repository, not actual production branch.
  git(cwd,'checkout','-b','fictional-b');(cwd/'game.mjs').write_text(source(name+'-乙'));branch=commit(cwd,'虚构队友乙调整主题',author='Virtual Learner B')
  git(cwd,'checkout','main');(cwd/'game.mjs').write_text(source(name+'-甲'));main=commit(cwd,'虚构队友甲调整主题')
  result=git(cwd,'merge','--no-ff','fictional-b',ok=False);conflict=(cwd/'game.mjs').read_text();assert result.returncode!=0 and '<<<<<<<' in conflict and '>>>>>>>' in conflict
  (cwd/'game.mjs').write_text(source(name+'-甲乙'));merged=commit(cwd,'解决虚构主题冲突');parents=git(cwd,'show','-s','--format=%P',merged).stdout.split();assert parents==[main,branch]
  good=run(cwd,['node','--test','--test-reporter=tap','game.test.mjs']);assert '# fail 0' in good.stdout
  # Real red/green transition of a fixed trusted sample.
  (cwd/'game.mjs').write_text(source(name+'-甲乙',wrong=True));bad=run(cwd,['node','--test','--test-reporter=tap','game.test.mjs'],ok=False);assert bad.returncode!=0 and '# fail 1' in bad.stdout
  review=[{'category':'边界','line':'score(n)','comment':'负值应限制为0，添加负值回归测试。'},{'category':'测试','line':'score positive','comment':'当前5分用例未覆盖低于0边界；补充一例并保留原移动边界测试。'}]
  (cwd/'game.mjs').write_text(source(name+'-甲乙'));(cwd/'game.test.mjs').write_text(tests(add=True));green=run(cwd,['node','--test','--test-reporter=tap','game.test.mjs']);assert '# fail 0' in green.stdout and '# tests 4' in green.stdout;fixed=commit(cwd,'修复得分并补回归测试')
  write_project(cwd,name);release=archive(cwd,f'lesson-{i}')
  # Independent enhanced project: distinct reset feature included and archive reopened separately.
  write_project(cwd,name,extra=True);project=archive(cwd,f'project-{i}')
  records.append({'theme':name,'commits':[one,two,three],'actualDiffIncludedScoreMove':True,'actualDiff':diff,'conflictExcerpt':conflict,'actualLog':git(cwd,'log','--oneline','--all').stdout,'fictionalBranch':branch,'mergeCommit':merged,'mergeParents':parents,'conflictObserved':True,'reviewSimulated':review,'beforeFailedExit':bad.returncode,'beforeTestOutput':bad.stdout.replace(str(cwd),'[fixture]'),'afterPassedExit':green.returncode,'afterTestOutput':green.stdout.replace(str(cwd),'[fixture]'),'afterTests':4,'fixCommit':fixed,'lessonArchive':release,'projectArchive':project,'remoteCount':0})
  print(name,'three commits, conflict, two parents, red-green, two archives verified',flush=True)
receipt={'scope':'trusted fictional disposable local repositories; not browser Git, real peer review, GitHub PR or publication','count':len(records),'records':records}
(ROOT/'git-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
