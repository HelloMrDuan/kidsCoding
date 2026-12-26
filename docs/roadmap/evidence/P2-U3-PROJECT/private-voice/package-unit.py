"""Package a complete receipt-backed unit for the user's private review. Never writes public assets."""
import argparse, json,pathlib,hashlib,zipfile
p=argparse.ArgumentParser();p.add_argument('--queue',required=True);p.add_argument('--audio-dir',required=True);p.add_argument('--unit',required=True);p.add_argument('--output',required=True);a=p.parse_args()
root=pathlib.Path(a.audio_dir);plan=json.loads(pathlib.Path(a.queue).read_text());assert a.unit in {'P0-U1','P0-U2','P0-U3','P0-U4','P1-U1','P1-U2','P1-U3','P1-U4','P0-P1','P2-U1','P2-U3'}
want={k for j in plan['missingQueue'] for k in j['audioKeys'] if a.unit=='P0-P1' or k.startswith(a.unit+'-')};assert want
rows=[json.loads(s) for s in (root/'receipts.jsonl').read_text().splitlines()]
chosen=[r for r in rows if any(k in want for k in r['audioKeys'])]
covered={k for r in chosen for k in r['audioKeys'] if k in want};assert covered==want,(len(covered),len(want))
meta={e['audioKey']:e for e in plan['entries']};out=pathlib.Path(a.output);assert not out.exists();assert 'public' not in out.resolve().parts
idx=[]
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for r in chosen:
  assert r['provider']=='Microsoft Edge Read Aloud' and r['productionApproved'] is False
  name=r['legacyRecipeHash'][:24]+'.mp3';f=root/name;assert hashlib.sha256(f.read_bytes()).hexdigest()==r['sha256'] and r['media']['peakPcm16']>0
  z.write(f,'audio/'+name)
  for key in r['audioKeys']:
   if key in want:
    e=meta[key];idx.append({'audioKey':key,'speaker':e['speaker'],'category':e['category'],'text':e['text'],'privateFile':'audio/'+name,'sha256':r['sha256']})
 info={'unit':a.unit,'provider':'Microsoft Edge Read Aloud (edge-tts 7.3.1)','usage':'internal-acceptance-only','productionApproved':False,'coveredAudioKeys':len(covered),'uniqueAudioFiles':len(chosen),'durationSeconds':round(sum(r['media']['durationSeconds'] for r in chosen),3),'bytes':sum(r['media']['bytes'] for r in chosen),'index':idx}
 z.writestr('internal-audio-index.json',json.dumps(info,ensure_ascii=False,indent=2)+'\n')
 z.writestr('receipts.jsonl',''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in chosen))
 z.writestr('README.txt',a.unit+' 当前全部缺失配音键内部验收样本。原声线、实际音频和校验见清单。仅供项目内部试听，不代表正式开放、商业发行批准或独立教学验收。勿直接推送公开GitHub/生产。原静态索引保持不变。\n')
with zipfile.ZipFile(out) as z:assert z.testzip() is None
print(json.dumps({**{k:v for k,v in info.items() if k!='index'},'zipBytes':out.stat().st_size,'zipSha256':hashlib.sha256(out.read_bytes()).hexdigest()},ensure_ascii=False,indent=2))
