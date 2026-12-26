"""Azure Speech existing authorized resource, private generation only.
Default is offline dry run. Explicit --execute performs a bounded batch.
The resource key is read from an existing environment variable or a hidden local prompt.
Never put keys in CLI args, index, logs, or committed files.
"""
import argparse,datetime,getpass,hashlib,json,os,pathlib,re,subprocess,sys,time,urllib.request,urllib.error,xml.etree.ElementTree as ET
VERSION='ops-059-azure-speech-pilot-v1'
VOICES={'xiaoxiao':'zh-CN-XiaoxiaoNeural','xiaoyi':'zh-CN-XiaoyiNeural'}
FORMAT='audio-24khz-48kbitrate-mono-mp3'
NS='http://www.w3.org/2001/10/synthesis'
ET.register_namespace('',NS)
def ssml(job):
    root=ET.Element('{'+NS+'}speak',{'version':'1.0','{http://www.w3.org/XML/1998/namespace}lang':'zh-CN'})
    voice=ET.SubElement(root,'{'+NS+'}voice',{'name':job['voice']})
    p=ET.SubElement(voice,'{'+NS+'}prosody',{'rate':job['rate'],'pitch':job['pitch']});p.text=job['text']
    return ET.tostring(root,encoding='utf-8')
def digest(job):
    return hashlib.sha256('\n'.join([job['text'],job['speaker'],job['voice'],job['rate'],job['pitch'],VERSION]).encode()).hexdigest()
def validate(jobs):
    seen=set()
    for job in jobs:
        assert job['speaker'] in VOICES and VOICES[job['speaker']]==job['voice']
        assert re.fullmatch(r'[+-][0-9]+%',job['rate']) and re.fullmatch(r'[+-][0-9]+Hz',job['pitch'])
        assert 0<len(job['text'])<=4000
        h=digest(job);assert h not in seen;seen.add(h)
        if 'id' in job:assert job['id']==h
        if 'privateFilename' in job:assert job['privateFilename']==h[:24]+'.mp3'
        root=ET.fromstring(ssml(job));assert root[0][0].text==job['text']
    return seen
def endpoint(region,cloud):
    assert re.fullmatch('[a-z0-9]+',region)
    if cloud=='china':assert region.startswith('china')
    else:assert not region.startswith('china')
    return f'https://{region}.tts.speech.'+('azure.cn' if cloud=='china' else 'microsoft.com')+'/cognitiveservices/v1'
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        raise RuntimeError('Unexpected redirect; refused to forward credentials')
def actual_request(job,url,key):
    request=urllib.request.Request(url,data=ssml(job),headers={'Ocp-Apim-Subscription-Key':key,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':FORMAT,'User-Agent':'KidsCoding-private-voice-review'},method='POST')
    opener=urllib.request.build_opener(NoRedirect())
    with opener.open(request,timeout=45) as response:
        if response.status!=200:raise RuntimeError('Synthesis did not return success')
        typ=response.headers.get_content_type()
        if typ not in ('audio/mpeg','audio/mp3','application/octet-stream'):raise RuntimeError('Unexpected content type')
        data=response.read(16*1024*1024+1)
        if len(data)>16*1024*1024:raise RuntimeError('Audio exceeds size bound')
        return data,response.headers.get('x-requestid') or response.headers.get('x-ms-request-id')
def ffprobe(path):
    cp=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_name,sample_rate,channels','-of','json',str(path)],capture_output=True,text=True,timeout=30,check=True)
    info=json.loads(cp.stdout);stream=info['streams'][0];duration=float(info['format']['duration'])
    assert stream['codec_name']=='mp3' and int(stream['channels'])==1 and int(stream['sample_rate'])==24000 and duration>0
    return {'durationSeconds':duration,'sampleRate':24000,'channels':1,'codec':'mp3'}
def read_queue(plan,kind):
    if kind=='pilot':return plan['jobs']
    return plan['missingQueue' if kind=='missing' else 'conditionalFullReplacementQueue']
def run(args,transport=actual_request,inspect=ffprobe,key=None):
    plan=json.loads(pathlib.Path(args.plan).read_text());jobs=read_queue(plan,args.queue)
    validate(jobs);limit=min(args.max_jobs,len(jobs))
    if not args.execute:
        print(json.dumps({'queue':args.queue,'totalJobs':len(jobs),'maxJobs':limit,'charactersInNextJobs':sum(len(j['text']) for j in jobs[:limit]),'networkRequests':0,'audioGenerated':0},ensure_ascii=False));return
    if args.queue=='replacement' and not args.allow_replacement:raise RuntimeError('Replacement needs separate explicit authorization')
    if args.queue!='pilot' and not args.pilot_reviewed:raise RuntimeError('Batch needs recorded pilot listening approval')
    if not args.region or not args.cloud:raise RuntimeError('Set the actual Speech resource region and cloud')
    key=key or os.environ.get('AZURE_SPEECH_KEY') or os.environ.get('SPEECH_KEY')
    if not key and args.prompt_key:key=getpass.getpass('Existing Azure Speech key (local hidden input): ')
    if not key:raise RuntimeError('No authorized Speech credential available')
    url=endpoint(args.region,args.cloud)
    raw_out=pathlib.Path(args.output)
    if raw_out.is_symlink():raise RuntimeError('No symlink output')
    out=raw_out.resolve()
    if any(x.casefold() in ('public','node_modules') for x in out.parts):raise RuntimeError('Use separate private output directory, not public assets')
    out.mkdir(parents=True,exist_ok=True)
    if out.is_symlink():raise RuntimeError('No symlink output')
    receipts_path=out/'receipts.jsonl'
    receipts={}
    if receipts_path.exists():
        for row in receipts_path.read_text().splitlines():
            item=json.loads(row); assert item['provider']=='Azure Speech' and item['generatorVersion']==VERSION and item['cloud']==args.cloud and item['region']==args.region
            if item['jobHash'] in receipts:raise RuntimeError('Duplicate receipt')
            receipts[item['jobHash']]=item
    generated=0;skip=0
    for job in jobs:
        h=digest(job);dest=out/(h[:24]+'.mp3')
        if dest.exists() or h in receipts:
            if h not in receipts or not dest.is_file() or dest.is_symlink() or hashlib.sha256(dest.read_bytes()).hexdigest()!=receipts[h]['sha256']:
                raise RuntimeError('Existing file is not an exact receipt-backed Azure output; refused to reuse')
            skip+=1;continue
        if generated>=limit:break
        try:data,request_id=transport(job,url,key)
        except urllib.error.HTTPError as e:raise RuntimeError(f'Azure HTTP {e.code}; stopped, no retry/bypass') from None
        tmp=out/(h[:24]+'.tmp.mp3')
        if tmp.exists():raise RuntimeError('Review previous partial output before restart')
        with tmp.open('xb') as f:f.write(data)
        try:media=inspect(tmp)
        except Exception:raise RuntimeError('Provider output failed local MP3 validation, preserved privately') from None
        sha=hashlib.sha256(data).hexdigest()
        tmp.rename(dest)
        receipt={'provider':'Azure Speech','generatorVersion':VERSION,'cloud':args.cloud,'region':args.region,'jobHash':h,'sha256':sha,'bytes':len(data),'voice':job['voice'],'rate':job['rate'],'pitch':job['pitch'],'utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'providerRequestId':request_id,'media':media,'productionApproved':False}
        with receipts_path.open('a',encoding='utf-8') as f:f.write(json.dumps(receipt,ensure_ascii=False)+'\n')
        generated+=1;print(f'Validated private output {generated}/{limit}; no credentials printed',flush=True)
        if args.delay>0:time.sleep(args.delay)
    print(json.dumps({'generated':generated,'receiptBackedSkipped':skip,'remainingQueue':len(jobs)-sum(digest(j) in receipts for j in jobs)-generated,'productionApproved':False}))
def cli():
    p=argparse.ArgumentParser()
    p.add_argument('--plan',required=True);p.add_argument('--queue',choices=['pilot','missing','replacement'],default='pilot')
    p.add_argument('--output',required=True);p.add_argument('--cloud',choices=['global','china']);p.add_argument('--region')
    p.add_argument('--max-jobs',type=int,default=4);p.add_argument('--delay',type=float,default=.5)
    p.add_argument('--execute',action='store_true');p.add_argument('--prompt-key',action='store_true')
    p.add_argument('--pilot-reviewed',action='store_true');p.add_argument('--allow-replacement',action='store_true')
    args=p.parse_args()
    if not 1<=args.max_jobs<=100:raise RuntimeError('Bound each batch to 1–100 jobs')
    run(args)
if __name__=='__main__':
    cli()
