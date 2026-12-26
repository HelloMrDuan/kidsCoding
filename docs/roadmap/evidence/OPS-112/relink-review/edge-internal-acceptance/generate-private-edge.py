"""Existing free Edge TTS workflow, LOCAL INTERNAL ACCEPTANCE ONLY.
Do not deploy or expose outputs. No paid service, no proxy override, no TLS weakening.
Stop at first provider error; preserve the partial sample for independent review.
"""
import argparse, asyncio, datetime, hashlib, importlib, importlib.metadata, json, os, pathlib, re, ssl, subprocess, sys, array
import edge_tts

VERSION='7.3.1'
GENERATOR='ops-059-v1'
PROVIDER='Microsoft Edge Read Aloud'
VOICES={'xiaoxiao':'zh-CN-XiaoxiaoNeural','xiaoyi':'zh-CN-XiaoyiNeural'}
def digest(j):
    return hashlib.sha256('\n'.join([j['text'],j['speaker'],j['voice'],j['rate'],j['pitch'],GENERATOR]).encode()).hexdigest()
def media(path):
    cp=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration,size:stream=codec_name,sample_rate,channels','-of','json',str(path)],capture_output=True,text=True,timeout=30,check=True)
    j=json.loads(cp.stdout);s=j['streams'][0];n=int(j['format']['size']);d=float(j['format']['duration'])
    assert s['codec_name']=='mp3' and s['sample_rate']=='24000' and s['channels']==1 and d>0 and n>0
    pcm=subprocess.run(['ffmpeg','-v','error','-i',str(path),'-f','s16le','-ac','1','-'],capture_output=True,timeout=35,check=True).stdout
    samples=array.array('h');samples.frombytes(pcm)
    if sys.byteorder!='little':samples.byteswap()
    peak=max(map(abs,samples),default=0)
    assert peak>0
    return {'durationSeconds':d,'bytes':n,'codec':'mp3','sampleRate':24000,'channels':1,'peakPcm16':peak}

def receipt(job,file):
    h=digest(job)
    return {'provider':PROVIDER,'engine':'edge-tts '+VERSION,'generatorVersion':GENERATOR,'usage':'internal-acceptance-only','productionApproved':False,'legacyRecipeHash':h,'audioKeys':job['audioKeys'],'text':job['text'],'voice':job['voice'],'rate':job['rate'],'pitch':job['pitch'],'sha256':hashlib.sha256(file.read_bytes()).hexdigest(),'media':media(file),'utc':datetime.datetime.now(datetime.timezone.utc).isoformat()}

async def run(a):
    plan=json.loads(pathlib.Path(a.queue).read_text())
    assert importlib.metadata.version('edge-tts')==VERSION
    jobs=plan['missingQueue']
    for j in jobs:
        assert VOICES[j['speaker']]==j['voice']
        assert j['text'] and re.fullmatch(r'[+-][0-9]+%',j['rate']) and re.fullmatch(r'[+-][0-9]+Hz',j['pitch'])
    jobs=sorted(jobs,key=lambda j: (0 if any(k.startswith('P1-') for k in j['audioKeys']) else 1, j['audioKeys'][0]))
    hashes=[digest(j) for j in jobs]; assert len(hashes)==len(set(hashes))
    out=pathlib.Path(a.output).resolve()
    assert 'public' not in out.parts and 'node_modules' not in out.parts
    if not a.execute:
        print(json.dumps({'jobs':len(jobs),'p1Jobs':sum(any(k.startswith('P1-') for k in j['audioKeys']) for j in jobs),'networkRequests':0,'audioGenerated':0}));return
    assert 1<=a.limit<=100 and a.delay>=1.0
    out.mkdir(parents=True,exist_ok=True)
    log=out/'receipts.jsonl';records={}
    if log.exists():
        for line in log.read_text().splitlines():
            r=json.loads(line);assert r['provider']==PROVIDER and r['engine']=='edge-tts '+VERSION and r['productionApproved'] is False
            assert r['legacyRecipeHash'] not in records
            records[r['legacyRecipeHash']]=r
    # Use already configured trusted local CA if present. Verify certificate + hostname.
    ctx=importlib.import_module('edge_tts.communicate')._SSL_CTX
    if os.environ.get('SSL_CERT_FILE'):ctx.load_verify_locations(cafile=os.environ['SSL_CERT_FILE'])
    assert ctx.verify_mode==ssl.CERT_REQUIRED and ctx.check_hostname
    # Only a separate receipt-backed true sample may resume; never use public recordings.
    made=0;skip=0
    for j in jobs:
        h=digest(j);target=out/(h[:24]+'.mp3')
        if target.exists() or h in records:
            if h not in records or not target.is_file() or target.is_symlink() or hashlib.sha256(target.read_bytes()).hexdigest()!=records[h]['sha256']:
                raise RuntimeError('Unverified previous file; refused to reuse')
            skip+=1;continue
        if made>=a.limit:break
        partial=out/(h[:24]+'.partial.mp3')
        if partial.exists():raise RuntimeError('Previous partial output needs review')
        try:
            await asyncio.wait_for(edge_tts.Communicate(j['text'],voice=j['voice'],rate=j['rate'],pitch=j['pitch'],volume='+0%').save(str(partial)),timeout=45)
            r=receipt(j,partial)
            partial.rename(target)
            with log.open('a',encoding='utf-8') as f:f.write(json.dumps(r,ensure_ascii=False)+'\n')
            records[h]=r;made+=1
            print(f'{made}/{a.limit} {j["audioKeys"][0]} {r["media"]["durationSeconds"]:.2f}s',flush=True)
        except Exception as e:
            print('STOPPED',j['audioKeys'][0],type(e).__name__,str(e)[:240],flush=True)
            raise
        await asyncio.sleep(a.delay)
    print(json.dumps({'new':made,'verifiedTotal':len(records),'totalJobs':len(jobs),'productionApproved':False},ensure_ascii=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--queue',required=True);p.add_argument('--output',required=True);p.add_argument('--limit',type=int,default=25);p.add_argument('--delay',type=float,default=1.5);p.add_argument('--execute',action='store_true')
    asyncio.run(run(p.parse_args()))
