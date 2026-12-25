# Generate a fixed diagnostic derived from the already verified live-u4
# harness. The production module validates actual iframe media in the browser.
# No student code or production routing changes.
from pathlib import Path
import sys
src, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)
for name in ("frame.html", "run-live.mjs", "parent.html"):
    (out / name).write_text((src / name).read_text())
p = out / "parent.html"
s = p.read_text()
s = s.replace("<script>\nconst f=", "<script type=\"module\">\nimport {createPygameRunBoundary} from './pygame-runtime-protocol.js'\nconst f=")
s = s.replace("let id=0,seq=0,active=false", "let boundary;let id=0,seq=0,active=false")
s = s.replace("if(m.kind==='READY'){resolve();return}", "if(m.kind==='READY'){resolve();return}\n if(m.kind==='LIVE_READY'){if(!boundary?.receive({origin:e.origin,source:e.source,data:{kind:'LOADED',id:m.id}}))throw Error('Protocol rejected ready');}\n if(m.kind==='STOPPED'){if(!boundary?.receive(e))throw Error('Protocol rejected stop acknowledgement');}\n if(m.kind==='FRAME'&&!boundary?.receive(e)){window.stale++;return;}")
s = s.replace("const ack={kind:'ACK',seq:m.seq,id:m.id};if(window.ackDelay)setTimeout(()=>f.contentWindow.postMessage(ack,'*'),window.ackDelay);else f.contentWindow.postMessage(ack,'*')", "const own=boundary;const ack=()=>{const credit=own.acknowledge('FRAME',m.seq);if(credit)f.contentWindow.postMessage({kind:'ACK',seq:credit.seq,id:credit.id},'*')};if(window.ackDelay)setTimeout(ack,window.ackDelay);else ack()")
s = s.replace("id++;seq=0;held.clear();active=true;", "id++;boundary=createPygameRunBoundary(f.contentWindow,id);seq=0;held.clear();active=true;")
s = s.replace("active=false;held.clear();stopAt=performance.now();send({kind:'STOP'})", "active=false;held.clear();stopAt=performance.now();const stop=boundary.requestStop();if(stop)send(stop)")
s = s.replace('src="/frame.html"', '').replace('</script>', "f.src='/frame.html'\n</script>")
p.write_text(s)
p = out / "run-live.mjs"
s = p.read_text().replace("['parent.html',fileURLToPath", "['pygame-runtime-protocol.js',fileURLToPath(new URL('pygame-runtime-protocol.js',import.meta.url))],['parent.html',fileURLToPath")
s = s.replace("new URL('../../../../../',import.meta.url)", "new URL('../../../../../../',import.meta.url)")
s = s.replace("console.log('PASS real", "console.log('PASS production typed parent media boundary against real")
p.write_text(s)
