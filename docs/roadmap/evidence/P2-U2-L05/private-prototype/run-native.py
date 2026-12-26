"""Actual map parsing and neighbor code vs independent all-cells oracle."""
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
env={};exec(ref.rsplit('\nexperiment(rows,row,col,directions)',1)[0],env)
checks=0;grids=0
for h,w in itertools.product(range(1,4),repeat=2):
 for flags in itertools.product('01',repeat=h*w):
  rr=[''.join(flags[i*w:(i+1)*w]) for i in range(h)]
  g=env['parse_grid'](rr);assert g==[[int(ch) for ch in line] for line in rr];before=[r.copy() for r in g];grids+=1
  for r,c in itertools.product(range(h),range(w)):
   if g[r][c]:continue
   for mode in [4,8]:
    expected=[[y,x] for y in range(h) for x in range(w) if not g[y][x] and ((abs(y-r)+abs(x-c)==1) if mode==4 else max(abs(y-r),abs(x-c))==1)]
    assert env['neighbors'](g,r,c,mode)==expected and g==before
    checks+=1
student=data['lesson']['practice']['starter'].replace('if False:  # TODO: 八方向时加入对角线','if directions == 8:').replace('\nexperiment(rows,row,col,directions)','\nprint("我的机器人地图")\nexperiment(rows,row,col,directions)')
examples=[{'rows':['000','000','000'],'row':0,'col':0,'directions':4},{'rows':['000','000','000'],'row':0,'col':0,'directions':8},{'rows':['010','000','000'],'row':1,'col':1,'directions':4},{'rows':['010','000','000'],'row':1,'col':1,'directions':8},{'rows':['00','10'],'row':0,'col':1,'directions':8},{'rows':['0'],'row':0,'col':0,'directions':4},{'rows':['1'],'row':0,'col':0,'directions':4},{'rows':['00','0'],'row':0,'col':0,'directions':4},{'rows':['00'],'row':-1,'col':0,'directions':8},{'rows':['000000']*6,'row':3,'col':3,'directions':8}]
practice=[]
for c in examples:
 out=run(student,c);assert out=='我的机器人地图\n'+run(ref,c);practice.append({'inputs':c,'actual':out})
assert '合法邻居数：2' in practice[0]['actual'] and '合法邻居数：3' in practice[1]['actual']
unrepaired=run(data['lesson']['practice']['starter'],examples[1]);assert '合法邻居数：2' in unrepaired
print('reference',len(rows),'correct; negatives',[sum(r['negativeDetected'] for r in rows if r['gate']==i) for i in [1,2]],'exhaustive grids',grids,'neighbors',checks,'practice',len(practice))
(p/'native-receipt.json').write_text(json.dumps({'pythonVersion':sys.version,'cases':rows,'exhaustiveGrids':grids,'neighborChecks':checks,'practice':practice,'practiceUnrepaired':unrepaired,'demoActual':run(ref,data['lesson']['demo']['inputs'])},ensure_ascii=False,indent=2)+'\n')
