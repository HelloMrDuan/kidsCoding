import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePygameClassroom } from './use-pygame-classroom'
import type { PygameAssetManifest } from './pygame-runtime-assets'
import { PYGAME_FRAME_BYTES } from './pygame-runtime-protocol'

const mock = vi.hoisted(() => ({ ports: [] as Array<{target: Window; send: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn>}>, clear: vi.fn(), paint: vi.fn() }))
vi.mock('./pygame-runtime-assets', () => ({
  createPygameAssetLoader: () => async () => ({js:new ArrayBuffer(1),wasm:new ArrayBuffer(1),stdlib:new ArrayBuffer(1),pygame:new ArrayBuffer(1)}),
}))
vi.mock('./pygame-run-controller', async importOriginal => {
  const actual = await importOriginal<typeof import('./pygame-run-controller')>()
  return {
    ...actual,
    openPygameOpaquePort: (host: HTMLElement) => {
      const frame = host.ownerDocument.createElement('iframe')
      host.appendChild(frame)
      const port = {target:frame.contentWindow!,send:vi.fn(),destroy:vi.fn(()=>frame.remove())}
      mock.ports.push(port);return port
    },
  }
})
const manifest = {} as PygameAssetManifest
function Workspace({scope, config=manifest}: {scope:string;config?:PygameAssetManifest|null}) {
  const runner = usePygameClassroom(scope,config)
  return <div>
    <div ref={runner.hostRef}/>
    <canvas ref={runner.canvasRef} width={640} height={360} onFocus={runner.onFocus} onBlur={runner.onBlur}/>
    <button disabled={!runner.ready||runner.busy} onClick={()=>{void runner.runFromGesture('print(1)',[{}],'interactive')}}>Run</button>
    <button disabled={!runner.busy} onClick={runner.stop}>Stop</button>
    <output>{runner.status?.state.phase ?? 'idle'}</output>
  </div>
}

beforeEach(()=>{
  mock.ports.length=0;mock.clear.mockClear();mock.paint.mockClear()
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({clearRect:mock.clear,putImageData:mock.paint} as unknown as CanvasRenderingContext2D)
  vi.stubGlobal('ImageData',class {constructor(public data:Uint8ClampedArray,public width:number,public height:number){}})
})
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals()})
async function deliver(data: unknown, port = mock.ports.at(-1)!) {
  await act(async()=>{window.dispatchEvent(new MessageEvent('message',{origin:'null',source:port.target,data}));await Promise.resolve()})
}

describe('OPS-112 React classroom runtime binding',()=>{
  it('does not start a runtime without a trusted manifest',()=>{
    render(<Workspace scope="A:lesson" config={null}/>)
    expect((screen.getByRole('button',{name:'Run'}) as HTMLButtonElement).disabled).toBe(true)
    expect(mock.ports).toHaveLength(0)
  })
  it('renders admitted pixels, then retires the old owner at scope commit and ignores its messages',async()=>{
    const view=render(<Workspace scope="A:lesson"/>)
    fireEvent.click(screen.getByRole('button',{name:'Run'}))
    const old=mock.ports[0]
    await deliver({kind:'READY'});await deliver({kind:'LOADED',id:1})
    const buffer=new ArrayBuffer(PYGAME_FRAME_BYTES);new Uint8Array(buffer)[0]=12
    await deliver({kind:'FRAME',id:1,seq:1,width:640,height:360,buffer})
    expect(mock.paint).toHaveBeenCalledTimes(1)
    expect(mock.paint.mock.calls[0][0].data[0]).toBe(12)
    view.rerender(<Workspace scope="B:lesson"/>)
    expect(old.destroy).toHaveBeenCalledOnce()
    expect((screen.getByRole('button',{name:'Run'}) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('button',{name:'Run'}))
    await deliver({kind:'READY'});await deliver({kind:'LOADED',id:1})
    await deliver({kind:'FRAME',id:1,seq:2,width:640,height:360,buffer},old)
    expect(mock.paint).toHaveBeenCalledTimes(1)
    await deliver({kind:'FRAME',id:1,seq:1,width:640,height:360,buffer})
    expect(mock.paint).toHaveBeenCalledTimes(2)
    await deliver({kind:'DONE',id:1})
    await waitFor(()=>expect((screen.getByRole('button',{name:'Run'}) as HTMLButtonElement).disabled).toBe(false))
    expect(view.container.querySelectorAll('iframe')).toHaveLength(0)
  })
})
