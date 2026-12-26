"""Private original classroom acceptance only. Never commit the overlay or assets."""
import argparse,json,pathlib,hashlib,shutil,subprocess
p=argparse.ArgumentParser();p.add_argument('--repo',required=True);p.add_argument('--queue',required=True);p.add_argument('--audio-dir',required=True);p.add_argument('--prefix',required=True);p.add_argument('--evidence-dir',required=True)
a=p.parse_args();repo=pathlib.Path(a.repo).resolve();app=repo/'apps/web';idx=app/'src/features/lessons/voice/coach-audio-index.json';evidence=pathlib.Path(a.evidence_dir);evidence.mkdir(parents=True,exist_ok=True)
assert a.prefix in ('P0','P1','P0-U1','P0-U2','P0-U3','P0-U4','P1-U1','P1-U2','P1-U3','P1-U4','P0-P1','P2-U1','P2-U2')
base=idx.read_bytes();sha=hashlib.sha256(base).hexdigest()
assert sha in ('db56206c9abed7a001f8c3fbba5cb128cad6fb2e2b520da9403dbf5cf3795d0e','fc48e0c45709d092cf8c612fe03c68ad420b0bf4ef652313b539c129cc1250fa')
backup=evidence/'original-index.json';assert not backup.exists();backup.write_bytes(base)
plan=json.loads(pathlib.Path(a.queue).read_text());want={k for j in plan['missingQueue'] for k in j['audioKeys'] if a.prefix=='P0-P1' or k.startswith(a.prefix+'-')};meta={e['audioKey']:e for e in plan['entries']}
rows=[json.loads(s) for s in (pathlib.Path(a.audio_dir)/'receipts.jsonl').read_text().splitlines()];got={k for r in rows for k in r['audioKeys']};assert want and want<=got,(len(want),len(want&got))
dest=app/'public/audio/coach/private-edge-acceptance';assert not dest.exists();dest.mkdir(parents=True)
sels=[]
for r in rows:
 if not any(k in want for k in r['audioKeys']):continue
 assert r['productionApproved'] is False
 name=r['legacyRecipeHash'][:24]+'.mp3';src=pathlib.Path(a.audio_dir)/name;assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256'] and r['media']['peakPcm16']>0
 shutil.copyfile(src,dest/name)
 for key in r['audioKeys']:
  if key in want:
   e=meta[key];sels.append({'audioKey':key,'speaker':e['speaker'],'category':e['category'],'text':e['text'],'file':'/audio/coach/private-edge-acceptance/'+name,'sha256':r['sha256']})
assert len(sels)==len(want)
data=json.loads(base);legacy=[x for x in data['entries'] if x['audioKey'] not in want]
# Restored original stack contains two excluded P0 clips; never keep the same overwritten key.
data['entries']=legacy+[{k:v for k,v in e.items() if k!='sha256'} for e in sels]
idx.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
(evidence/'private-index-entries.json').write_text(json.dumps(sels,ensure_ascii=False,indent=2)+'\n')
print('Private overlay only',len(sels),'keys',len(list(dest.glob('*.mp3'))),'unique MP3, original index SHA',sha)
