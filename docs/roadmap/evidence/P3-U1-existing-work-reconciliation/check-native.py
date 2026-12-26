"""Re-run exact incoming PR fixture cases and actual L04 E2E solution. L05 reference is independent, not claimed authored by prior PR."""
import json,subprocess,sys
from pathlib import Path
d=json.loads(Path('fixtures.json').read_text())
def run(src,f,args):
 code=src+'\ntry:\n print('+f+'(*'+repr(list(args))+'))\nexcept Exception as e:\n print("ERROR:"+type(e).__name__)'
 r=subprocess.run([sys.executable,'-I','-c',code],capture_output=True,text=True,timeout=3)
 assert r.returncode==0,r.stderr
 return r.stdout[:-1] if r.stdout.endswith('\n') else r.stdout
l05reference='''import csv,io
def clean_table(csv_text,fill_value):
 fill=fill_value.strip()
 if not fill:raise ValueError("missing fill")
 reader=csv.DictReader(io.StringIO(csv_text))
 if not reader.fieldnames:raise ValueError("missing header")
 target=io.StringIO()
 writer=csv.DictWriter(target,fieldnames=reader.fieldnames,lineterminator="\\n")
 writer.writeheader()
 for row in reader:
  writer.writerow({key:(value or "").strip() or fill for key,value in row.items()})
 return target.getvalue()'''
rows=[]
for key,src in [('l04',d['l04OriginalE2ESolution']),('l05',l05reference)]:
 lesson=d[key]
 for c in lesson['cases']:
  got=run(src,c['function'],c['args']);bad=run(lesson['startCode'],c['function'],c['args'])
  assert got==c['expected'],(key,c,got)
  assert bad!=c['expected']
  rows.append({'lesson':key,'input':c['args'],'actual':got,'expected':c['expected'],'starterOutput':bad,'source':'exact original E2E' if key=='l04' else 'independent reference against PR fixture'})
print('Exact remote fixtures', {k:sum(r['lesson']==k for r in rows) for k in ['l04','l05']}, 'all original starters fail')
Path('native-receipt.json').write_text(json.dumps({'results':rows,'pythonVersion':sys.version},ensure_ascii=False,indent=2)+'\n')
