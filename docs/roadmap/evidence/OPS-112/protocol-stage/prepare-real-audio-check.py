# Use exact production boundary module against the proven actual mixer harness.
from pathlib import Path
import sys
src, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)
for name in ("frame.html", "run-audio.mjs", "parent.html"):
    (out / name).write_text((src / name).read_text())
p = out / "parent.html"
s = p.read_text()
s = s.replace("<script>\nconst f=", "<script type=\"module\">\nimport {createPygameRunBoundary} from './pygame-runtime-protocol.js'\nconst f=")
s = s.replace('let ctx,monitor,run=null,id=0','let ctx,monitor,run=null,id=0,boundary')
s = s.replace("if(m.kind==='READY'){resolve();return}", "if(m.kind==='READY'){resolve();return}\n if(m.kind==='READY_AUDIO'){if(!boundary?.receive({origin:e.origin,source:e.source,data:{kind:'LOADED',id:m.id}}))throw Error('Protocol rejected ready');}\n if(m.kind==='DONE'||m.kind==='STOPPED'){if(!boundary?.receive(e))throw Error('Protocol rejected terminal');}\n if(m.kind==='PCM'&&!boundary?.receive(e)){reject(m);return;}")
s = s.replace("send({kind:'ACK',seq:m.seq,id:m.id})", "const credit=boundary.acknowledge('PCM',m.seq);if(credit)send({kind:'ACK',seq:credit.seq,id:credit.id})")
s = s.replace("run={id:++id,accept:true", "boundary=createPygameRunBoundary(f.contentWindow,++id);run={id,accept:true")
s = s.replace("shut();window.stoppedAt=performance.now();send({kind:'STOP',id:run.id})", "shut();window.stoppedAt=performance.now();const stop=boundary.requestStop();if(stop)send(stop)")
s = s.replace('src="/frame.html"', '').replace('</script>', "f.src='/frame.html'\n</script>")
p.write_text(s)
p = out / "run-audio.mjs"
s = p.read_text().replace("['parent.html',fileURLToPath", "['pygame-runtime-protocol.js',fileURLToPath(new URL('pygame-runtime-protocol.js',import.meta.url))],['parent.html',fileURLToPath")
s = s.replace("new URL('../../../../../',import.meta.url)", "new URL('../../../../../../',import.meta.url)")
s = s.replace("PASS real SDL_mixer", "PASS production parent media boundary + real SDL_mixer")
p.write_text(s)
