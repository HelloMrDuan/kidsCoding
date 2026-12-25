import { describe, expect, it, vi } from 'vitest'
import { PygameClassroomSession, pygameFrameChanged, pygameObservationChanged } from './pygame-classroom-session'
import type { PygameRunPort } from './pygame-run-controller'
import { PYGAME_FRAME_BYTES } from './pygame-runtime-protocol'

function setup() {
  const ports: Array<PygameRunPort & { send: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }> = []
  const audio = { beginRunFromGesture: vi.fn(), enableFromGesture: vi.fn(), play: vi.fn(), stopRun: vi.fn(), dispose: vi.fn(), setMuted: vi.fn() }
  const onFrame = vi.fn(), onCaseState = vi.fn()
  const session = new PygameClassroomSession({
    createAudio: () => audio, onFrame, onCaseState,
    openPort: () => {
      const p = { target: {} as Window, send: vi.fn(), destroy: vi.fn() }
      ports.push(p); return p
    },
    loadAssets: async () => ({ js: new ArrayBuffer(1), wasm: new ArrayBuffer(1), stdlib: new ArrayBuffer(1), pygame: new ArrayBuffer(1) }),
  })
  const receive = (data: unknown, p = ports.at(-1)!) => session.receive({ origin: 'null', source: p.target, data })
  async function loaded(id: number) {
    receive({ kind: 'READY' })
    await Promise.resolve()
    expect(receive({ kind: 'LOADED', id })).toBe(true)
  }
  function frame(id: number, value: number) {
    const buffer = new ArrayBuffer(PYGAME_FRAME_BYTES)
    new Uint8Array(buffer)[0] = value
    receive({ kind: 'FRAME', id, seq: 1, width: 640, height: 360, buffer })
    return buffer
  }
  return { session, audio, ports, onFrame, onCaseState, receive, loaded, frame }
}

describe('OPS-112 classroom batch lifecycle', () => {
  it('serializes fresh silent cases, snapshots inputs, isolates retired frames and records actual last pixels', async () => {
    const s = setup(), fixtures = [{frames: 1}, {frames: 2}]
    const result = s.session.runFromGesture('print(frames)', fixtures, 'check')
    fixtures[1].frames = 99
    expect(s.audio.beginRunFromGesture).not.toHaveBeenCalled()
    await s.loaded(1)
    expect(s.ports[0].send.mock.calls[0][0]).toMatchObject({kind:'INIT',source:'print(frames)',inputs:{frames:1}})
    expect(s.session.key('ArrowLeft', true)).toBe(false)
    const buffer = s.frame(1, 12)
    new Uint8Array(buffer)[0] = 99
    s.receive({kind:'STDOUT',id:1,text:'1\n'})
    s.receive({kind:'DONE',id:1})
    expect(s.ports[0].destroy).toHaveBeenCalledOnce()
    await Promise.resolve()
    expect(s.ports).toHaveLength(2)
    expect(s.receive({kind:'STDOUT',id:1,text:'old'},s.ports[0])).toBe(false)
    await s.loaded(2)
    expect(s.ports[1].send.mock.calls[0][0]).toMatchObject({kind:'INIT',inputs:{frames:2}})
    s.frame(2, 34)
    s.receive({kind:'STDOUT',id:2,text:'2\n'})
    s.receive({kind:'DONE',id:2})
    const value = await result
    expect(value.kind).toBe('done')
    if (value.kind !== 'done') throw new Error('not done')
    expect(value.cases.map(c => c.output)).toEqual(['1\n','2\n'])
    expect(value.cases.map(c => new Uint8Array(c.lastFrame!)[0])).toEqual([12,34])
    expect(s.audio.beginRunFromGesture).not.toHaveBeenCalled()
    expect(s.session.busy).toBe(false)
  })

  it('starts an interactive case with one immediate audio gesture; Stop cancels the whole result', async () => {
    const s = setup()
    const result = s.session.runFromGesture('while True: pass', [{}], 'interactive')
    expect(s.audio.beginRunFromGesture).toHaveBeenCalledWith(1)
    await s.loaded(1)
    s.session.setFocus(true)
    expect(s.session.key('ArrowLeft', true)).toBe(true)
    s.session.stop()
    expect(s.session.key('ArrowLeft', false)).toBe(false)
    expect(s.receive({kind:'STDOUT',id:1,text:'late'})).toBe(false)
    s.receive({kind:'STOPPED',id:1})
    expect(await result).toEqual({kind:'stopped'})
    expect(s.ports[0].destroy).toHaveBeenCalledOnce()
  })

  it('retiring a scope between cases prevents a queued new runtime; a new scope cannot accept old frames', async () => {
    const a = setup()
    const run = a.session.runFromGesture('pass', [{}, {}], 'check')
    await a.loaded(1); a.receive({kind:'DONE',id:1})
    a.session.dispose()
    expect(await run).toEqual({kind:'stopped'})
    await Promise.resolve()
    expect(a.ports).toHaveLength(1)
    const b = setup()
    const newer = b.session.runFromGesture('pass',[{}],'interactive')
    await b.loaded(1)
    expect(b.receive({kind:'STDOUT',id:1,text:'private A'},a.ports[0])).toBe(false)
    b.receive({kind:'DONE',id:1})
    expect(await newer).toEqual({kind:'done',cases:[{inputs:{},output:''}]})
  })

  it('preserves learner errors but aborts unavailable infrastructure, never treating it as a grading observation', async () => {
    const s = setup()
    const result = s.session.runFromGesture('x', [{},{}], 'check')
    await s.loaded(1); s.receive({kind:'ERROR',id:1,text:'NameError'})
    await Promise.resolve(); await s.loaded(2); s.receive({kind:'DONE',id:2})
    expect(await result).toEqual({kind:'done',cases:[{inputs:{},output:'',error:'NameError'},{inputs:{},output:''}]})
    const broken = new PygameClassroomSession({
      openPort: () => { throw new Error('offline') }, loadAssets: vi.fn(), onFrame: vi.fn(),
    })
    expect(await broken.runFromGesture('pass',[{},{}],'check')).toMatchObject({kind:'error'})
    expect(broken.busy).toBe(false)
  })

  it('aborts a loaded batch on final-frame transport failure instead of counting a learner mistake', async () => {
    const s = setup()
    const failed = s.session.runFromGesture('pass', [{},{}], 'check')
    await s.loaded(1); s.frame(1, 88)
    s.receive({kind:'STDOUT',id:1,text:'correct output'})
    expect(s.receive({kind:'ERROR',id:1,text:'最终画面确认超时',reason:'transport'})).toBe(true)
    expect(await failed).toEqual({kind:'error',text:'最终画面确认超时'})
    await Promise.resolve()
    expect(s.ports).toHaveLength(1)
    expect(s.ports[0].destroy).toHaveBeenCalledOnce()
    expect(s.session.busy).toBe(false)
  })

  it('refuses unexpected fixture data and invalid batch without opening anything', async () => {
    const s = setup()
    for (const fixtures of [[],[{expected:'foo'}],Array(13).fill({}),[undefined]]) {
      expect(await s.session.runFromGesture('pass',fixtures,'check')).toMatchObject({kind:'error'})
    }
    expect(await s.session.runFromGesture('pass',[{},{}],'interactive')).toMatchObject({kind:'error'})
    expect(s.ports).toHaveLength(0)
  })
})

describe('actual observation comparison', () => {
  it('distinguishes visual evidence from stdout and rejects different fixtures or errors', () => {
    const a = {inputs:{frames:1},output:'same',lastFrame:new ArrayBuffer(PYGAME_FRAME_BYTES)}
    const b = {...a,lastFrame:a.lastFrame.slice(0)}
    expect(pygameObservationChanged(a,b)).toBe(false)
    new Uint8Array(b.lastFrame)[4] = 1
    expect(pygameFrameChanged(a,b)).toBe(true)
    expect(pygameObservationChanged(a,b)).toBe(true)
    expect(pygameFrameChanged(a,{...a,output:'changed'})).toBe(false)
    expect(pygameObservationChanged(a,{...a,output:'changed'})).toBe(true)
    expect(pygameObservationChanged(a,{...b,error:'bad'})).toBe(false)
    expect(pygameObservationChanged(a,{...b,inputs:{frames:2}})).toBe(false)
  })
})
