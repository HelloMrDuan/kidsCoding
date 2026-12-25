from pathlib import Path
import sys
root,out=map(Path,sys.argv[1:])
live=(root/'live-u4/frame.html').read_text()
audio=(root/'audio-pcm/frame.html').read_text()
# Adapt only fixed diagnostic envelope to actual product protocol. Original
# static course code, Worker CSP and WASM bytes are unchanged.
live=live.replace("emit('LIVE_READY',true);setTimeout(tick,0)","emit('LIVE_READY',true);if(d.source==='fixed-spin'||d.source==='fixed-force'){while(true)mod._live_tick()}setTimeout(tick,0)")
live=live.replace("d.kind==='ACK'&&d.seq===pending","d.kind==='FRAME_ACK'&&d.seq===pending").replace("['ACK','FOCUS','KEY']","['FRAME_ACK','FOCUS','KEY']")
live=live.replace("let active=null,id=null,expected=0","let active=null,id=null,expected=0,force=false")
live=live.replace("if(d.kind==='STOP'&&d.id===id){","if(d.kind==='STOP'&&d.id===id){if(force)return;")
live=live.replace("id=d.id;expected=0","id=d.id;expected=0;force=d.source==='fixed-force'")
live=live.replace("}else parent.postMessage(m,'*')", "}else if(m.kind==='LIVE_READY')parent.postMessage({kind:'LOADED',id:m.id},'*');else if(m.kind==='STDOUT'||m.kind==='ERROR')parent.postMessage({kind:m.kind,id:m.id,text:String(m.detail)},'*');else parent.postMessage(m,'*')")
live=live.replace("kind:'ERROR',id,detail:e.message","kind:'ERROR',id,text:e.message")
audio=audio.replace("d.kind==='ACK'","d.kind==='PCM_ACK'")
audio=audio.replace("id=d.id;expected=0;delayNext=false","id=d.id;expected=0;delayNext=false;d.mode=2")
# mode is fixed 2 in trusted diagnostic, not specified by student source.
audio=audio.replace("||![0,1,2,3].includes(d.mode)","")
audio=audio.replace("}else parent.postMessage(m,'*')", "}else if(m.kind==='READY_AUDIO')parent.postMessage({kind:'LOADED',id:m.id},'*');else if(m.kind==='STDOUT'||m.kind==='ERROR')parent.postMessage({kind:m.kind,id:m.id,text:String(m.detail)},'*');else parent.postMessage(m,'*')")
audio=audio.replace("kind:'ERROR',id,detail:e.message","kind:'ERROR',id,text:e.message")
(out/'frame-live.html').write_text(live)
(out/'frame-audio.html').write_text(audio)
