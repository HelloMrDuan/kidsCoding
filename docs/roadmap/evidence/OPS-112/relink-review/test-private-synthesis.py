"""Offline structural tests only; no real synthesis or audio claims."""
import importlib.util, pathlib,tempfile,types,json,hashlib,contextlib,io
p=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('synth',p/'synthesize-private.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
job={'speaker':'xiaoxiao','voice':m.VOICES['xiaoxiao'],'rate':'+2%','pitch':'+2Hz','text':'离线 & <测试>'}
calls=[]
def mock(j,url,key):
 assert key=='test-placeholder-not-a-real-key' and url=='https://eastus.tts.speech.microsoft.com/cognitiveservices/v1'
 calls.append(j);return b'deterministic TEST bytes, not audio','test-receipt'
def fake_inspect(path):
 assert path.read_bytes()==b'deterministic TEST bytes, not audio';return {'testOnly':True}
with tempfile.TemporaryDirectory() as root:
 root=pathlib.Path(root);plan=root/'plan.json';plan.write_text(json.dumps({'jobs':[job]}))
 a=types.SimpleNamespace(plan=plan,queue='pilot',max_jobs=4,execute=False,allow_replacement=False,pilot_reviewed=False,region='eastus',cloud='global',prompt_key=False,output=root/'out',delay=0)
 m.run(a,transport=mock,inspect=fake_inspect,key='test-placeholder-not-a-real-key');assert len(calls)==0 and not a.output.exists()
 a.execute=True;m.run(a,transport=mock,inspect=fake_inspect,key='test-placeholder-not-a-real-key');assert len(calls)==1
 m.run(a,transport=mock,inspect=fake_inspect,key='test-placeholder-not-a-real-key');assert len(calls)==1
 f=a.output/(m.digest(job)[:24]+'.mp3');f.write_bytes(b'changed test bytes')
 try:m.run(a,transport=mock,inspect=fake_inspect,key='test-placeholder-not-a-real-key')
 except RuntimeError as e:assert 'refused to reuse' in str(e)
 else:raise AssertionError('tampered file reused')
 assert len(calls)==1
 for bad in ['eastus@example.org','eastus/','chinaeast2']:
  try:m.endpoint(bad,'global')
  except AssertionError:pass
  else:raise AssertionError('unsafe endpoint accepted')
 assert m.endpoint('chinaeast2','china')=='https://chinaeast2.tts.speech.azure.cn/cognitiveservices/v1'
 try:m.validate([{**job,'voice':'some-other-voice'}])
 except AssertionError:pass
 else:raise AssertionError('voice substituted')
 print('Offline tests passed: no-op, XML escape, fixed official endpoint, bounded fresh output, receipt-backed resume, tampered rejection, voice mismatch. Mock bytes only.')
