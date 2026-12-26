"""Verify only receipt-backed original private prototype recordings."""
import argparse,json,hashlib,collections
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--root',required=True,type=Path);p.add_argument('--start',type=int,required=True);p.add_argument('--end',type=int,required=True);p.add_argument('--batch',required=True);p.add_argument('--package',type=Path);a=p.parse_args()
root=a.root
plan=json.loads((root/'prototype-voice-queue.json').read_text());queue=plan['missingQueue'];assert plan['prototypeOnly'] and plan['productionApproved'] is False
jobs={hashlib.sha256('\n'.join([j['text'],j['speaker'],j['voice'],j['rate'],j['pitch'],'ops-059-v1']).encode()).hexdigest():j for j in queue}
lines=(root/'audio/receipts.jsonl').read_text().splitlines();rows=[json.loads(s) for s in lines[:a.end]]
assert len(rows)==a.end and len({r['legacyRecipeHash'] for r in rows})==len(rows)
covered=set();totals=collections.Counter();counts=collections.Counter()
for j in queue:
 for k in j['audioKeys']:totals[k.split('/')[0]]+=1
for r in rows:
 j=jobs[r['legacyRecipeHash']];assert all(r[k]==j[k] for k in ('audioKeys','text','voice','rate','pitch'))
 assert r['productionApproved'] is False and r['usage']=='internal-acceptance-only'
 f=root/'audio'/(r['legacyRecipeHash'][:24]+'.mp3');b=f.read_bytes()
 assert r['sha256']==hashlib.sha256(b).hexdigest() and len(b)==r['media']['bytes']
 assert r['media']['codec']=='mp3' and r['media']['sampleRate']==24000 and r['media']['channels']==1 and r['media']['durationSeconds']>0 and r['media']['peakPcm16']>0
 for k in j['audioKeys']:
  assert k not in covered;covered.add(k);counts[k.split('/')[0]]+=1
summary={'totalVerifiedJobs':len(rows),'newJobs':a.end-a.start,'coveredRefs':len(covered),'totalMissingJobs':len(queue),'byLesson':{k:{'coveredRefs':counts[k],'totalRefs':v} for k,v in sorted(totals.items())},'totalBytes':sum(r['media']['bytes'] for r in rows),'durationSeconds':round(sum(r['media']['durationSeconds'] for r in rows),3),'nonzeroPcmReceiptAndActualHashVerified':True,'productionApproved':False,'prototypeOnly':True}
if a.package:summary['unitPackage']=json.loads(a.package.read_text())
(root/f'{a.batch}-receipts.jsonl').write_text('\n'.join(lines[a.start:a.end])+'\n')
(root/f'{a.batch}-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(summary,ensure_ascii=False))
