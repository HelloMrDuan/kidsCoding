"""Independent references to retest exact closed PR fixtures, not old author code or release candidate."""
import csv,io,json,math,statistics
def avg_median(json_text,digits):
    try:
        nums=json.loads(json_text);d=int(digits)
    except (TypeError,ValueError):raise ValueError('invalid input')
    if not isinstance(nums,list) or not nums or not 0<=d<=10 or any(type(x) not in (int,float) or not math.isfinite(x) for x in nums):raise ValueError('invalid number or digits')
    return f'平均：{statistics.mean(nums):.{d}f}；中位数：{statistics.median(nums):.{d}f}'
def read_rows(text,column,minrows,nonnegative=False):
    reader=csv.DictReader(io.StringIO(text))
    if reader.fieldnames!=['项目',column]:raise ValueError('headers')
    rows=[]
    for r in reader:
        try:raw=(r[column] or '').strip();value=float(raw)
        except (TypeError,ValueError):raise ValueError('numeric')
        if not r['项目'] or None in r or not math.isfinite(value) or (nonnegative and value<0):raise ValueError('row')
        rows.append((r['项目'],raw,value))
    if len(rows)<minrows:raise ValueError('row count')
    return rows
def bars(rows,width):
    peak=max(v for _,_,v in rows)
    return '\n'.join(f'{name}：'+('#'*max(1,round(v/peak*width)) if v>0 else '')+f' ({raw})' for name,raw,v in rows)
def bar_chart(csv_text,max_width):
    try:w=int(max_width)
    except ValueError:raise ValueError('width')
    if not 5<=w<=40:raise ValueError('width')
    rows=read_rows(csv_text,'人数',2,True)
    if any(v!=int(v) for _,_,v in rows):raise ValueError('count')
    return bars(rows,w)
def shares(rows,digits):
    total=sum(v for _,_,v in rows)
    if total<=0:raise ValueError('total')
    scale=10**digits
    units=[round(v/total*100*scale) for _,_,v in rows]
    best=max(range(len(rows)),key=lambda i:rows[i][2]);units[best]+=100*scale-sum(units)
    return '\n'.join(f'{n}：{raw} ({u/scale:.{digits}f}%)' for (n,raw,_),u in zip(rows,units))
def parse_digits(digits):
    try:d=int(digits)
    except ValueError:raise ValueError('digits')
    if d not in (0,1,2):raise ValueError('digits')
    return d
def pie_share(csv_text,digits):
    return shares(read_rows(csv_text,'金额',2,True),parse_digits(digits))
def outliers(rows,threshold):
    try:t=float(threshold)
    except ValueError:raise ValueError('threshold')
    if not math.isfinite(t) or t<=0:raise ValueError('threshold')
    nums=[v for _,_,v in rows];mean=statistics.mean(nums);sd=statistics.pstdev(nums)
    if sd==0:raise ValueError('zero deviation')
    return '\n'.join(f'{name}：{raw}' for name,raw,v in rows if abs(v-mean)>t*sd) or '无异常'
def find_outliers(csv_text,threshold):
    return outliers(read_rows(csv_text,'数值',3),threshold)
def campus_report(csv_text,threshold,digits):
    rows=read_rows(csv_text,'数值',3,True);d=parse_digits(digits);nums=[v for _,_,v in rows]
    return f'平均：{statistics.mean(nums):.{d}f}；中位数：{statistics.median(nums):.{d}f}\n占比：\n'+shares(rows,d)+'\n柱状：\n'+bars(rows,20)+'\n异常：\n'+outliers(rows,threshold)
