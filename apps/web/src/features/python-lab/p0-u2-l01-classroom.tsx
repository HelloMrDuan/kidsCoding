'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { EditorView } from '@codemirror/view'
import { PythonCodeEditor } from '@/features/create/python-code-editor'
import { WeatherIllustration } from '@/components/python-lab/WeatherIllustration'
import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import { readOwnerScoped, writeOwnerScoped } from '@/features/lessons/owner-scoped-storage'
import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import type { StudioLesson } from '@/features/lessons/studio/studio-lesson'
import { ReadAloudButton } from '@/features/lessons/voice/read-aloud'
import { draftKeyFor } from '@/features/lessons/workspace/lesson-contract'
import { PRACTICE_STORAGE_PREFIX } from '@/features/progress/local-practice'
import { downloadPythonFile } from '@/features/progress/python-download'
import { pythonHintLayers } from './python-error-hints'
import { compareWeatherRun, demoCode, differsFromPracticeStarter, P0_U2_L01_ID as ID, P0_U2_L01_TITLE as TITLE, WEATHER_DRAFT_KEY, WEATHER_GATES, WEATHER_PRACTICE, weatherOutput } from './p0-u2-l01-lesson'
import { P0_U2_L01_TEACHER_IMAGE, P0_U2_L01_VOICE as voice } from './p0-u2-l01-voice'
import { useTemperaturePython, type TemperatureResult } from './use-temperature-python'
import { showWeatherTrace, weatherTraceLines } from './weather-trace-lines'
import { PythonLessonGuide } from './python-lesson-guide'
import styles from './p0-u2-l01.module.css'

type Phase = 'recap' | 'concept' | 'demo' | 'gate' | 'practice' | 'summary'
type Pane = 'task' | 'code' | 'result'
type ShownResult = TemperatureResult & { temperature: number; expected?: string; passed?: boolean }
type Draft = { phase: Phase; gate: number; codes: string[]; practice: string; temperatures?: [string, string]; savedAt?: string }

const startDraft: Draft = { phase: 'recap', gate: 0, codes: WEATHER_GATES.map(g => g.starter), practice: WEATHER_PRACTICE.starter }
const initialTemperatures: [string, string] = ['9', '25']
const phases: Phase[] = ['recap','concept','demo','gate','practice','summary']
const boundaryCards = [9, 10, 24, 25]
const emptyTrace: TemperatureResult['trace'] = []

function readDraft(owner: string): Draft {
  try {
    const data: unknown = JSON.parse(readOwnerScoped(owner, WEATHER_DRAFT_KEY) ?? 'null')
    if (!data || typeof data !== 'object') return startDraft
    const d = data as Partial<Draft>
    if (!Array.isArray(d.codes) || d.codes.length !== WEATHER_GATES.length ||
      d.codes.some(c => typeof c !== 'string' || c.length > 5000) ||
      typeof d.practice !== 'string' || d.practice.length > 5000 ||
      typeof d.gate !== 'number' || !Number.isInteger(d.gate) || d.gate < 0 || d.gate >= WEATHER_GATES.length ||
      !d.phase || !phases.includes(d.phase)) return startDraft
    const temperatures = Array.isArray(d.temperatures) && d.temperatures.length === 2 &&
      d.temperatures.every(value => typeof value === 'string' && value.length < 16) ? d.temperatures : initialTemperatures
    return { codes: d.codes, practice: d.practice, gate: d.gate, phase: d.phase === 'summary' ? 'practice' : d.phase,
      temperatures, savedAt: typeof d.savedAt === 'string' ? d.savedAt : undefined }
  } catch { return startDraft }
}

export function P0U2L01Classroom() {
  const owner = useResolvedDraftOwner()
  if (!isKnownOwner(owner)) return <main className={styles.pending} aria-busy="true">正在确认本机草稿身份。若长时间没有响应，请刷新后重试。</main>
  return <WeatherClassroom key={owner} owner={owner!} />
}

function WeatherScene({ result, temperature }: { result?: ShownResult; temperature: number }) {
  const output = result && !result.error ? result.output.trimEnd() : ''
  const outfit = result && !result.error ? weatherOutput(result.output) ?? undefined : undefined
  return <figure className={styles.scene} data-testid="p0-result-scene" data-outfit={outfit ?? 'pending'}>
    <WeatherIllustration temperature={temperature} outfit={outfit} />
    <figcaption><strong>{temperature} °C</strong><span>{result?.error ? '程序报错' : output || (result ? '程序没有输出' : '运行后看穿衣结果')}</span></figcaption>
  </figure>
}

function BranchPath({ result, jump }: { result?: ShownResult; jump: (line: number) => void }) {
  return <section className={styles.path} aria-label="Python 判断路径">
    <h3>程序走了哪条路？</h3>
    {!result?.trace.length ? <p>{result ? '本次没有可展示的条件路径，请看实际输出。' : '先运行，再看哪些条件成立。'}</p> :
      <ol data-testid="p0-branch-path">{result.trace.map((step,index) => <li key={index} data-value={step.value}>
        <button type="button" onClick={() => jump(step.line)} title={`查看第 ${step.line} 行`}>
          <code>{step.kind}{step.condition && ` ${step.condition}`}</code>
          <span>{step.kind === 'else' ? '走入这条路' : step.value ? 'True · 成立' : 'False · 不成立'}</span>
        </button>
      </li>)}</ol>}
  </section>
}

function WeatherClassroom({ owner }: { owner: string }) {
  const [draft, setDraft] = useState(() => readDraft(owner))
  const { phase, gate, codes, practice } = draft
  const current = WEATHER_GATES[gate]
  const [pane, setPane] = useState<Pane>('task')
  const [hints, setHints] = useState(0)
  const [hintsOpen, setHintsOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [prediction, setPrediction] = useState<'same' | 'different' | null>(null)
  const [results, setResults] = useState<ShownResult[]>([])
  const [problem, setProblem] = useState('')
  const [saveState, setSaveState] = useState<'saved' | 'unsaved' | 'failed'>(draft.savedAt ? 'saved' : 'unsaved')
  const [temp, setTemp] = useState(9)
  const [runKind, setRunKind] = useState<'experiment' | 'check'>('experiment')
  const [practiceA, practiceB] = draft.temperatures ?? initialTemperatures
  const [editorSeed, setEditorSeed] = useState(0)
  const editor = useRef<EditorView | null>(null)
  const screen = useRef<HTMLDivElement>(null)
  const stageScroll = useRef<HTMLDivElement>(null)
  const taskScroll = useRef<HTMLDivElement>(null)
  const { frame, busy, ready, run: runPython, stop } = useTemperaturePython()
  const teaching = phase === 'recap' || phase === 'concept' || phase === 'demo'
  const work = phase === 'gate' || phase === 'practice'
  const code = teaching ? demoCode : phase === 'gate' ? codes[gate] : practice
  const passed = phase === 'gate' && runKind === 'check' && results.length === current.cases.length && results.every(r => r.passed)
  const practicePassed = phase === 'practice' && practice.trim() !== WEATHER_PRACTICE.starter.trim() && results.length === 2 &&
    results.every(r => !r.error && r.output.trim()) && results[0].output.trimEnd() !== results[1].output.trimEnd() &&
    results.some(r => differsFromPracticeStarter(r.temperature, r.output))
  const outputMismatch = results.some(r => r.passed === false)
  const errorText = problem || results.find(r => r.error)?.error || ''
  const correction = errorText || outputMismatch ? pythonHintLayers(errorText || null, outputMismatch) : null
  const goal = phase === 'gate' ? current.title : phase === 'practice' ? WEATHER_PRACTICE.title : '分支与循环 · 第一课'
  const shell: StudioLesson = {
    lessonId: ID, title: TITLE, engine: 'python', backHref: `/learn/catalog/${ID}`,
    goal5: ['用条件判断选一条路。', '为晨跑同学提供穿衣建议。', '能验证 9、10、24、25 度。', '名片用变量，今天用整数温度。', goal],
    brief: '为不同温度选择一条穿衣建议。', step: goal,
    hints: voice.tasks[gate].hints.map(h => h.text) as StudioLesson['hints'], draftKey: draftKeyFor(ID),
    judging: { stageRule: '读取 Python 标准输出', taskRule: '全部温度卡正确', knowledgeRule: '能解释边界', scopeLabel: '教学定向' },
    progress: { label: '关卡', current: gate + 1, total: WEATHER_GATES.length },
  }

  useEffect(() => {
    if (draft === startDraft) return
    const timer = window.setTimeout(() => {
      const saved = writeOwnerScoped(owner, WEATHER_DRAFT_KEY, JSON.stringify({ ...draft, savedAt: new Date().toISOString() }))
      setSaveState(saved ? 'saved' : 'failed')
    }, 400)
    return () => clearTimeout(timer)
  }, [draft, owner])

  function phaseTo(next: Phase) {
    setDraft(prev => ({ ...prev, phase: next }))
    if (next !== 'summary') setResults([])
    setProblem(''); setHints(0); setHintsOpen(false); setPrediction(null); setPane('task')
    screen.current?.scrollTo(0, 0)
    taskScroll.current?.scrollTo(0, 0)
    stageScroll.current?.scrollTo(0, 0)
  }

  function clearRun() { setResults([]); setProblem('') }

  function updateCode(next: string) {
    setDraft(prev => phase === 'practice' ? { ...prev, practice: next } : { ...prev, codes: prev.codes.map((c,i) => i===gate ? next : c) })
    clearRun(); setSaveState('unsaved')
  }

  async function run(kind: 'experiment' | 'check' = 'check') {
    let temperatures: number[]
    if (teaching || (phase === 'gate' && kind === 'experiment')) temperatures = [temp]
    else if (phase === 'practice') {
      temperatures = [Number(practiceA), Number(practiceB)]
      if (!practiceA.trim() || !practiceB.trim() || temperatures[0] === temperatures[1] || temperatures.some(t=>!Number.isInteger(t)||t< -40||t>60)) {
        setPane('result'); setProblem('请输入两个不同的整度数（−40 到 60）。'); return
      }
    } else temperatures = current.cases.map(item => item[0])
    clearRun(); setPane('result'); setRunKind(kind)
    try {
      const rows = await runPython(code, temperatures)
      const grades = phase === 'gate' && kind === 'check' ? compareWeatherRun(current.cases, rows) : []
      setResults(rows.map((row,index) => ({ ...row, temperature: temperatures[index], expected: grades[index]?.expected, passed: grades[index]?.passed })))
      const focus = grades.find(row => !row.passed)?.temperature ?? (temperatures.includes(temp) ? temp : temperatures[temperatures.length - 1])
      setTemp(focus)
    } catch (error) { setProblem(error instanceof Error ? error.message : '本次运行失败，请重试。') }
  }

  function save() {
    const savedAt = new Date().toISOString()
    const saved = writeOwnerScoped(owner, WEATHER_DRAFT_KEY, JSON.stringify({ ...draft, savedAt }))
    setSaveState(saved ? 'saved' : 'failed')
  }

  function nextGate() {
    if (!passed || busy) return
    if (gate === WEATHER_GATES.length - 1) { phaseTo('practice'); return }
    setDraft(prev => ({ ...prev, gate: prev.gate + 1 }))
    setTemp(25); clearRun(); setHints(0); setHintsOpen(false); setPane('task')
    taskScroll.current?.scrollTo(0, 0)
    stageScroll.current?.scrollTo(0, 0)
  }

  function finish() {
    if (!practicePassed || busy) return
    if (!writeOwnerScoped(owner, PRACTICE_STORAGE_PREFIX + ID, JSON.stringify({ source: `temp = ${Number(practiceA)}\n${practice}`, passed: true, savedAt: new Date().toISOString() }))) {
      setProblem('本机无法保存作品。可下载 .py 后再试。'); return
    }
    phaseTo('summary')
  }

  const speech = phase === 'recap' ? voice.recap : phase === 'concept' ? voice.concept : phase === 'demo' ? voice.demo : voice.completion
  const status = busy ? 'Python 正在运行…' : errorText ? (problem || '程序报错，请查看下方调试信息。') :
    passed ? `本关通过。${current.encouragement}` : outputMismatch ? '有温度卡的结果不符，修改后再检查。' :
    practicePassed ? '已运行出两种不同结果。说说你改了哪条规则。' : results.length ?
    (phase === 'practice' ? '试两个能验证新规则的温度。至少一条建议要和原来不同。' : '运行完成。') : '先预测结果，再运行代码。'
  const selected = results.find(r => r.temperature === temp)
  const trace = selected?.error ? emptyTrace : selected?.trace ?? emptyTrace
  useEffect(() => {
    editor.current?.dispatch({ effects: showWeatherTrace.of(trace) })
  }, [trace, phase, gate, editorSeed])

  const title = phase === 'recap' ? '晨跑前，该穿什么？' : phase === 'concept' ? '一次判断，只走一条路' : phase === 'demo' ? '试试 9 °C 和 10 °C' : goal

  function jumpToLine(line: number) {
    const view = editor.current
    if (!view || line > view.state.doc.lines) return
    const row = view.state.doc.line(line)
    setPane('code')
    view.dispatch({ selection: { anchor: row.from, head: row.to }, effects: EditorView.scrollIntoView(row.from) })
  }

  return <StudioShell lesson={shell} saveState={work ? saveState : undefined} backLabel="课程详情"
    guide={{ open: guideOpen, onToggle: () => setGuideOpen(!guideOpen), panel: <PythonLessonGuide
      goals={shell.goal5.slice(0,3)} goalVoice={voice.objectives}
      knowledge={[{term:'if',explanation:'先检查第一条条件。'},{term:'elif',explanation:'前面都不成立时，再检查这一条。'},{term:'else',explanation:'其余情况走这条路。'}]}
      levels={WEATHER_GATES.map((level,i)=>({title:level.title,status:phase==='practice'||phase==='summary'||i<gate||(i===gate&&passed)?'completed':phase==='gate'&&i===gate?'current':'upcoming'}))}
      hints={phase==='gate'?voice.tasks[gate].hints:[]} hintsOpen={hintsOpen} visibleHintCount={hints}
      onRevealHint={()=>{setHints(value=>Math.min(3,value+1));setHintsOpen(true)}} onToggleHints={()=>setHintsOpen(!hintsOpen)} onClose={()=>setGuideOpen(false)} /> }}
    shellControl={{ run: () => { if (work || teaching) void run() }, stop: () => stop(), save, running: busy,
      saveState, judgment: null, topbar: { showGoal: false, showHelp: false } }}>
    <div className={styles.body} ref={screen} data-testid="p0-classroom" data-phase={phase}>
      <iframe ref={frame} src="/python-lab-sandbox.html" sandbox="allow-scripts" title="隔离 Python 执行器" hidden />
      <>
        <nav className={styles.tabs} aria-label="课堂分区">{([['task','任务'],['code','代码'],['result','结果']] as const).map(([key,label])=><button type="button" key={key} data-testid={`p0-tab-${key}`} aria-pressed={pane===key} onClick={()=>setPane(key)}>{label}</button>)}</nav>
        <div className={styles.lessonProgress} aria-label="当前学习进度">
          <span>{phase === 'gate' ? `第 ${gate + 1} / ${WEATHER_GATES.length} 关` : teaching ? '老师带你试一试' : phase === 'practice' ? '独立练习' : '课程总结'}</span>
          <strong>{phase === 'summary' ? '我的穿衣助手' : title}</strong>
          <progress aria-label="课堂三关进度" max={WEATHER_GATES.length} value={teaching ? 0 : phase === 'gate' ? gate + Number(passed) : WEATHER_GATES.length} />
        </div>
        <div className={styles.workspace} data-pane={pane}>
          <section ref={taskScroll} className={`${styles.card} ${styles.task}`} data-pane-region="task" aria-label="当前任务">
            <div className={styles.teacher}><Image src={P0_U2_L01_TEACHER_IMAGE} alt="晓晓老师" width={54} height={60} unoptimized/><b>晓晓老师</b></div>
            <h2>{phase === 'summary' ? '你的穿衣助手已保存' : title}</h2>
            {teaching ? <>
              {phase === 'recap' && <><p>上节课换一个昵称，名片就变了。今天把温度交给程序。</p><h3>今天学会三件事</h3><ol><li>比较整数温度。</li><li>用 if、elif、else 只选一条建议。</li><li>用 9、10、24、25 度检查边界。</li></ol><ReadAloudButton {...voice.objectives} label="听学习目标" testId="p0-objectives-audio" />
                <p>晨跑快开始了。9°C 和 10°C，要穿同样的衣服吗？</p><ReadAloudButton {...voice.opening} label="听晨跑故事" testId="p0-story-audio" /></>}
              {phase === 'concept' && <p>if 条件成立就走第一条路，else 接住其余情况。后来还可以用 elif 再问一个问题。</p>}
              {phase === 'demo' && <p>先试 9 °C，再试 10 °C。看看两个温度为什么得到不同建议。</p>}
              <ReadAloudButton {...speech} testId={`p0-${phase}-audio`} label="听晓晓老师讲解" />
              <button type="button" className="kc-action-surface" data-testid="p0-next-phase" disabled={busy} onClick={()=>phaseTo(phase === 'recap' ? 'concept' : phase === 'concept' ? 'demo' : 'gate')}>{phase === 'recap' ? '看温度怎么选路' : phase === 'concept' ? '跟老师试一试' : '我来编程'}</button>
            </> : phase === 'summary' ? <>
              <p>先看 if，没命中才看 elif。剩下的走 else。</p><p>你改了哪个边界？</p><p>下一节：猜数字小游戏。</p>
              <ReadAloudButton {...voice.completion} testId="p0-summary-audio" label="听完成回顾" />
              <ReadAloudButton {...voice.next} testId="p0-next-audio" label="听下节预告" />
              <Link href="/learn/catalog/P0-U2-L02" className={styles.secondary}>看看下一课</Link>
              <button type="button" className="kc-action-surface" data-testid="p0-export" onClick={()=>downloadPythonFile(`temp = ${Number(practiceA)}\n${practice}`,ID)}>下载作品 .py</button>
              <Link href="/learn/portfolio?view=local" className={styles.secondary}>查看本机作品夹</Link><button type="button" className={styles.secondary} onClick={()=>phaseTo('practice')}>继续修改</button>
            </> : <>
              <p>{phase === 'gate' ? current.prediction : '改一条规则，找两个能验证它的相邻温度。'}</p>
              <div className={styles.taskBody}><h3>本关任务</h3><p>{phase === 'gate' ? current.task : WEATHER_PRACTICE.task}</p></div>
              <ReadAloudButton {...(phase === 'gate' ? voice.tasks[gate].task : voice.practice)} label="听任务" testId="p0-task-audio" />
            </>}
            {phase === 'gate' && !guideOpen && <>
              {gate < 2 && <div className={styles.prediction} aria-label="先猜一猜">
                <button type="button" className={styles.secondary} aria-pressed={prediction==='same'} onClick={()=>setPrediction('same')}>我猜一样</button>
                <button type="button" className={styles.secondary} aria-pressed={prediction==='different'} onClick={()=>setPrediction('different')}>我猜不同</button>
              </div>}
              <button type="button" data-testid="p0-hint" className={styles.secondary} aria-expanded={hintsOpen}
                onClick={()=>{ if(!hintsOpen){setHintsOpen(true);if(!hints)setHints(1)}else if(hints<3){setHints(hints+1)}else{setHintsOpen(false)} }}>
                {hintsOpen ? (hints===3 ? '收起提示' : `查看第 ${hints+1} 层提示`) : (hints ? '展开已看的提示' : '查看第 1 层提示')}
              </button>
              {hintsOpen && <ol className={styles.hints}>{voice.tasks[gate].hints.slice(0,hints).map(h=><li key={h.audioKey}>{h.text}<ReadAloudButton {...h} label="听提示" testId={`p0-audio-${h.audioKey.split('/').at(-1)}`} /></li>)}</ol>}
              {hintsOpen && hints < 3 && <button type="button" className={styles.secondary} onClick={()=>setHintsOpen(false)}>收起提示</button>}
            </>}
            <button type="button" className={`${styles.secondary} ${styles.phoneOnly}`} onClick={()=>setPane('code')}>去写代码</button>
          </section>
          <section className={`${styles.card} ${styles.editor}`} data-pane-region="code" aria-label="代码编辑">
            <div className={styles.bar}><h2>main.py</h2><span>{teaching ? '教师示例 · Python 3' : 'Python 3'}</span></div>
            <div className={styles.codeInput}><code>temp = {temp}</code><span>{phase === 'practice' || phase === 'summary' ? '当前查看的温度' : '实验输入'}</span></div>
            <PythonCodeEditor key={`${teaching?'teacher':phase}-${gate}-${editorSeed}`} initial={code} editorRef={editor} onChange={updateCode} syncInitial={false} readOnly={!work || busy} extension={weatherTraceLines} />
            {phase === 'practice' && <div className={`${styles.controls} ${styles.inputs}`}><label>温度卡 A <input type="number" data-testid="p0-practice-a" value={practiceA} disabled={busy} onChange={e=>{setDraft({ ...draft, temperatures: [e.target.value, practiceB] });clearRun()}}/></label><label>温度卡 B <input type="number" data-testid="p0-practice-b" value={practiceB} disabled={busy} onChange={e=>{setDraft({ ...draft, temperatures: [practiceA, e.target.value] });clearRun()}}/></label></div>}
            <div className={styles.controls}>
              {busy ? <button type="button" className={styles.secondary} onClick={()=>stop()}>停止运行</button> : phase !== 'summary' &&
                <button type="button" data-testid={teaching ? 'p0-demo-run' : 'p0-run'} className="kc-action-surface" disabled={!ready} onClick={()=>void run(teaching ? 'experiment' : 'check')}>{teaching ? '运行示范代码' : phase === 'practice' ? '运行我的规则' : '检查本关'}</button>}
              {work && <><button type="button" data-testid="p0-save" className={styles.secondary} onClick={save}>保存草稿</button>
                <button type="button" className={styles.secondary} disabled={busy} onClick={()=>{updateCode(phase==='gate'?current.starter:WEATHER_PRACTICE.starter);setEditorSeed(editorSeed+1)}}>恢复初始代码</button></>}
              {phase === 'practice' && <button type="button" className={styles.secondary} onClick={()=>downloadPythonFile(`temp = ${practiceA.trim() && Number.isInteger(Number(practiceA)) ? Number(practiceA) : 20}\n${practice}`,ID)}>下载 .py</button>}
            </div>
          </section>
          <section className={styles.card} data-pane-region="result" aria-label="运行结果">
            <div className={styles.bar}><h2>天气实验舞台</h2>{passed && selected?.passed && <span className={styles.passed}>本关通过</span>}</div>
            <div ref={stageScroll} className={styles.results}>
              <WeatherScene result={selected} temperature={temp}/>
              {phase !== 'practice' && phase !== 'summary' && <div className={styles.thermometer}>
                <label htmlFor="p0-temperature">实验温度 <strong>{temp} °C</strong></label>
                <input id="p0-temperature" data-testid={teaching ? 'p0-demo-temp' : 'p0-temperature'} type="range" min={-5} max={35} step={1}
                  value={temp} aria-valuetext={`${temp} 摄氏度`} disabled={busy} onChange={event=>setTemp(Number(event.target.value))} />
                <div className={styles.quickTemps}>{boundaryCards.map(value=><button key={value} type="button" disabled={busy} aria-pressed={temp===value}
                  className={styles.secondary} onClick={()=>setTemp(value)}>{value}°</button>)}</div>
                <button type="button" className={styles.secondary} data-testid="p0-try-temperature" disabled={!ready||busy} onClick={()=>void run('experiment')}>运行这个温度</button>
              </div>}
              {(phase === 'practice' || phase === 'summary') && results.length > 0 && <div className={styles.quickTemps}>{results.map(r=><button key={r.temperature}
                type="button" aria-pressed={temp===r.temperature} className={styles.secondary} onClick={()=>setTemp(r.temperature)}>{r.temperature} °C</button>)}</div>}
              <BranchPath result={selected} jump={jumpToLine} />
              <p role="status" data-testid="p0-feedback" className={styles.feedback}>{status}</p>
              <details className={styles.correction} open={errorText ? true : undefined}><summary>{runKind === 'check' && phase === 'gate' ? '各温度的 Python 输出' : 'Python 标准输出'}</summary>
                <pre className={styles.stdout} data-testid="p0-stdout" aria-label="Python 标准输出">{results.length ? results.map(r=>`${r.temperature} °C${r.passed===true?' · 通过':r.passed===false?' · 待修正':''}\n${r.error || r.output || '（无输出）'}${r.passed===false && !r.error ? `应为：${r.expected}`:''}`).join('\n') : errorText || '等待 Python 输出'}</pre>
              </details>
              {passed && <ReadAloudButton {...voice.success[gate]} label="听通过反馈" testId="p0-success-audio" />}
              {correction && <details className={styles.correction}><summary>如何修复</summary>
                {outputMismatch && !errorText && <><p>{voice.tasks[gate].correction.text}</p><ReadAloudButton {...voice.tasks[gate].correction} label="听本关纠错" testId="p0-gate-correction-audio" /></>}
                <ol>{correction.layers.map((text,i)=><li key={text}>{text}<ReadAloudButton text={text} audioKey={`python-shared/error-hint-${correction.kind}-${i+1}`} speaker="xiaoxiao" staticOnly label="听错因提示" testId={`p0-correction-audio-${i+1}`} /></li>)}</ol>
              </details>}
            </div>
              <div className={`${styles.controls} ${styles.stageActions}`}>
                {busy && <button type="button" data-testid="p0-stop" className={styles.secondary} onClick={()=>stop()}>停止运行</button>}
                <button type="button" className={`${styles.secondary} ${styles.phoneOnly}`} onClick={()=>setPane('code')}>返回代码</button>
                {phase === 'gate' && <button type="button" data-testid="p0-next" className="kc-action-surface" disabled={!passed||busy} onClick={nextGate}>{gate===2?'去独立练习':'下一关'}</button>}
                {phase === 'practice' && <button type="button" data-testid="p0-summary" className="kc-action-surface" disabled={!practicePassed||busy} onClick={finish}>保存作品并总结</button>}
              </div>
          </section>
        </div>
      </>
    </div>
  </StudioShell>
}
