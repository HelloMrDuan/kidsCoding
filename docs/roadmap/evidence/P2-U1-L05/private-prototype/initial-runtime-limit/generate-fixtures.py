"""Independent deterministic oracle for gate outputs; never invents elapsed times."""
import json,random
from pathlib import Path
def data(n,seed,ordered):
 a=random.Random(seed)
 values=[a.randrange(-1000,1001) for _ in range(n)]
 return sorted(values) if ordered else values
def insertion_count(a):
 # The insertion loop compares all earlier larger keys plus one stopping key
 # exactly when a smaller/equal earlier key exists. Independent of in-place sort.
 return sum(sum(v>x for v in a[:i])+int(any(v<=x for v in a[:i])) for i,x in enumerate(a) if i)
def expected(base,seed,ordered):
 lines=[];groups=[]
 for n in [base,base*2,base*4]:
  values=data(n,seed,ordered)
  b=n*(n-1)//2;i=insertion_count(values);groups.append((b,i))
  lines.append(f"规模 {n} | 冒泡输入 {n} | 插入输入 {n} | 同一输入：是")
  lines.append(f"比较次数：冒泡 {b} | 插入 {i} | 重复：3/3 | 结果正确：是 | 原始保留：是")
 scale=max(max(x) for x in groups) or 1
 lines.append("LINE 20 285 460 285")
 for j,(b,i) in enumerate(groups):
  for k,count in enumerate([b,i]):
   x=45+j*140+k*56;h=12+210*count//scale;y=285-h
   lines.append(f"POLYGON {x},285 {x},{y} {x+44},{y} {x+44},285")
 return '\n'.join(lines)
def case(base,seed,ordered):
 return {'inputs':{'base':base,'seed':seed,'ordered':ordered,'show_time':0},'output':expected(base,seed,ordered)}
g1=[case(5,42,0),case(10,7,0),case(20,-3,0),case(100,42,0),case(5,0,1),case(25,23,1)]
g2=[case(5,42,0),case(10,42,1),case(20,8,0),case(50,12,0),case(100,42,1),case(5,-5,0)]
Path(__file__).with_name('deterministic-fixtures.json').write_text(json.dumps([g1,g2],ensure_ascii=False,indent=2)+'\n')
