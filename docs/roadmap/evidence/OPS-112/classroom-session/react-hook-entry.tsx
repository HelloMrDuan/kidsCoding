import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {usePygameClassroom} from './src/features/python-lab/use-pygame-classroom'
import type {PygameAssetManifest} from './src/features/python-lab/pygame-runtime-assets'
declare const window: Window & {manifest:PygameAssetManifest; source:string; inputs:unknown[]; result:unknown; runs:unknown[]}
window.runs=[]
function App(){
 const [scope,setScope]=useState('A')
 const runtime=usePygameClassroom(scope,window.manifest)
 return <main><div ref={runtime.hostRef}/><canvas ref={runtime.canvasRef} width={640} height={360} tabIndex={0} style={{display:'block',width:'100%',maxWidth:640,height:'auto'}} onKeyDown={runtime.onKeyDown} onKeyUp={runtime.onKeyUp} onFocus={runtime.onFocus} onBlur={runtime.onBlur} onPointerDown={runtime.onPointerDown}/>
 <button id="run" disabled={!runtime.ready||runtime.busy} onClick={()=>{void runtime.runFromGesture(window.source,window.inputs,'interactive').then(result=>{window.result=result;window.runs.push({scope,kind:result.kind})})}}>Run</button>
 <button id="stop" disabled={!runtime.busy} onClick={runtime.stop}>Stop</button>
 <button id="switch" onClick={()=>setScope(scope==='A'?'B':'A')}>Switch</button><output id="scope">{scope}</output><output id="status">{runtime.status?.state.phase??'idle'}</output></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
