"""Read-only audit of public static coach assets in an exact Git commit; no TTS or deployment."""
import subprocess, json, hashlib, collections, pathlib, argparse
p=argparse.ArgumentParser();p.add_argument('--repo',required=True);p.add_argument('--output',required=True);args=p.parse_args()
out=pathlib.Path(args.output);out.mkdir(parents=True,exist_ok=True)
ref='54ca0f001cbb3bb52801d3080f86e59ecda3f956'
def git(*cmd):return subprocess.check_output(['git','-C',args.repo,*cmd])
def get(path):return git('show',ref+':'+path)
assert git('rev-parse',ref).decode().strip()==ref
index_raw=get('apps/web/src/features/lessons/voice/coach-audio-index.json')
manifest_raw=get('apps/web/public/audio/coach/manifest.json')
index=json.loads(index_raw);manifest=json.loads(manifest_raw)
files={}
for line in git('ls-tree','-r','-l',ref,'apps/web/public').decode().splitlines():
 meta,path=line.split('\t',1);mode,typ,sha,size=meta.split()
 if path.lower().endswith(('.mp3','.wav','.m4a','.ogg','.flac','.aac','.opus')):
  files['/'+path.removeprefix('apps/web/public/')]=(sha,int(size))
byfile=collections.defaultdict(list)
for row in manifest['entries']:byfile[row['file']].append(row)
i={r['audioKey']:(r['speaker'],r['category'],r['text'],r['file']) for r in index['entries']}
m={r['audioKey']:(r['speaker'],r['category'],r['text'],r['file']) for r in manifest['entries']}
assert len(i)==len(index['entries']) and len(m)==len(manifest['entries'])
missing=set(byfile)-set(files);orphans=set(files)-set(byfile)
mismatched=[f for f,rows in byfile.items() if f in files and any(r['bytes']!=files[f][1] or not r['available'] for r in rows)]
assert not missing and not orphans and not mismatched and i==m
hashes=[];byte_total=0
proc=subprocess.Popen(['git','-C',args.repo,'cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
for f,(sha,size) in sorted(files.items()):
 proc.stdin.write((sha+'\n').encode());proc.stdin.flush()
 header=proc.stdout.readline().decode().split();assert header==[sha,'blob',str(size)]
 content=proc.stdout.read(size);assert len(content)==size and proc.stdout.read(1)==b'\n'
 assert hashlib.sha1(b'blob '+str(size).encode()+b'\0'+content).hexdigest()==sha
 hashes.append(hashlib.sha256(content).hexdigest()+'  '+f)
 byte_total+=size
proc.stdin.close(); assert proc.wait()==0
inventory='\n'.join(hashes)+'\n';(out/'main-audio-sha256.txt').write_text(inventory)
# Inspect actual release recipe, not a Docker build or production registry action.
docker=get('deploy/Dockerfile.web').decode(); workflows=get('.github/workflows/deploy.yml').decode()
assert 'COPY --from=build --chown=app:app /app/public ./public' in docker
assert 'context: apps/web' in workflows and 'file: deploy/Dockerfile.web' in workflows
assert 'productionApproved' not in docker
summary={'sourceCommit':ref,'indexSha256':hashlib.sha256(index_raw).hexdigest(),'manifestSha256':hashlib.sha256(manifest_raw).hexdigest(),'provider':manifest['provider'],'productionApproved':manifest['productionApproved'],'usage':manifest['usage'],'indexOccurrences':len(i),'manifestOccurrences':len(m),'uniquePublicAudioFiles':len(files),'uniqueBytes':byte_total,'missing':len(missing),'orphans':len(orphans),'sizeOrAvailabilityMismatch':len(mismatched),'indexExactMatches':len(i),'inventorySha256':hashlib.sha256(inventory.encode()).hexdigest(),'dockerRecipeCopiesAllPublic':True,'dockerImageBuiltOrInspected':False,'publishedOrGenerated':False}
assert summary['productionApproved'] is False and byte_total==manifest['summary']['totalBytes']
(out/'main-audio-inventory-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(summary,ensure_ascii=False,indent=2))
