'use client'

import { useEffect, useRef, useState } from 'react'
import type { EditorView } from '@codemirror/view'
import Link from 'next/link'
import Image from 'next/image'
import { PythonCodeEditor } from '@/features/create/python-code-editor'
import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import { readOwnerScoped, writeOwnerScoped } from '@/features/lessons/owner-scoped-storage'
import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import type { StudioLesson } from '@/features/lessons/studio/studio-lesson'
import { ReadAloudButton } from '@/features/lessons/voice/read-aloud'
import { draftKeyFor } from '@/features/lessons/workspace/lesson-contract'
import { PRACTICE_STORAGE_PREFIX } from '@/features/progress/local-practice'
import { downloadPythonFile } from '@/features/progress/python-download'
import { P0_U2_L01_TEACHER_IMAGE } from './p0-u2-l01-voice'
import { isPythonUnitProject, pythonUnitClassroomHref, pythonUnitDetailHref, pythonUnitVoice } from './p0-u2-unit-catalog'
import { exportUnitSource, normalizeOutput, readUnitInputs, UNIT_PROJECT_ID, type PythonUnitLesson, type UnitInputs } from './p0-u2-unit-model'
import { pythonHintLayers } from './python-error-hints'
import { PythonLessonGuide } from './python-lesson-guide'
import { PythonUnitStage, unitInputLabel, type UnitObservation } from './python-unit-stage'
import { usePythonLabCases } from './use-temperature-python'
import weather from './p0-u2-l01.module.css'
import styles from './python-unit-lab.module.css'

type Phase = 'recap' | 'demo' | 'gate' | 'practice' | 'summary'
type Pane = 'task' | 'code' | 'result'
type Draft = { phase: Phase; gate: number; codes: string[]; practice: string; fields: Record<string, string>; savedAt?: string;
  modules?: string[]; practiceModule?: string }
const phases: Phase[] = ['recap','demo','gate','practice','summary']
const tabs: ReadonlyArray<readonly [Pane,string]> = [['task','任务'],['code','代码'],['result','结果']]
const keyFor = (id: string) => `kids-python-unit-v1:${id}`
const codeOK = (value: unknown) => typeof value === 'string' && value.length <= 5000

function loadDraft(owner: string, lesson: PythonUnitLesson): Draft {
  const fields = Object.fromEntries(lesson.fields.map(field => [field.key, field.initial]))
  const starter: Draft = { phase:'recap',gate:0,codes:lesson.gates.map(g=>g.starter),practice:lesson.practice.starter,fields }
  try {
    const saved = JSON.parse(readOwnerScoped(owner,keyFor(lesson.id)) ?? 'null') as Draft | null
    if (!saved || !Number.isInteger(saved.gate) || saved.gate < 0 || saved.gate >= lesson.gates.length ||
      !phases.includes(saved.phase) || !Array.isArray(saved.codes) || saved.codes.length !== lesson.gates.length ||
      !saved.codes.every(codeOK) || !codeOK(saved.practice)) return starter
    for (const field of lesson.fields) {
      const text = saved.fields?.[field.key]
      if (typeof text === 'string' && text.length <= 160) fields[field.key] = text
    }
    const modules = lesson.module?.gates.map((source,index) => codeOK(saved.modules?.[index]) ? saved.modules![index] : source)
    const practiceModule = typeof saved.practiceModule === 'string' && codeOK(saved.practiceModule) ? saved.practiceModule : lesson.module?.practice
    return {...saved,fields,modules,practiceModule,phase:saved.phase==='summary'?'practice':saved.phase}
  } catch { return starter }
}

function isProjectOutput(inputs: UnitInputs, output: string) {
  const cards = Array.isArray(inputs.cards) ? inputs.cards.filter((card): card is string => typeof card === 'string') : []
  const count = typeof inputs.want === 'number' ? Math.max(0, inputs.want) : 0
  if (!cards.length) return false
  const drawn = output.split('\n')
  if (!output || drawn.length > count || new Set(drawn).size !== drawn.length || !drawn.every(card=>cards.includes(card))) return false
  const stop = typeof inputs.stop === 'string' ? drawn.indexOf(inputs.stop) : -1
  return stop < 0 ? drawn.length === Math.min(count, new Set(cards).size) : stop === drawn.length - 1
}

export function PythonUnitClassroom({ lesson }: { lesson: PythonUnitLesson }) {
  const owner = useResolvedDraftOwner()
  if (!isKnownOwner(owner)) return <p className={weather.pending} role="status">正在确认本机草稿身份…</p>
  return <UnitWorkspace key={`${owner}:${lesson.id}`} owner={owner!} lesson={lesson}/>
}

function UnitWorkspace({ lesson, owner }: { lesson: PythonUnitLesson; owner: string }) {
  const [draft,setDraft] = useState(()=>loadDraft(owner,lesson))
  const [pane,setPane] = useState<Pane>('task')
  const [guideOpen,setGuideOpen] = useState(false)
  const [hints,setHints] = useState(0)
  const [hintsOpen,setHintsOpen] = useState(false)
  const [prediction,setPrediction] = useState('')
  const [observations,setObservations] = useState<UnitObservation[]>([])
  const [active,setActive] = useState(0)
  const [problem,setProblem] = useState('')
  const [evaluated,setEvaluated] = useState(false)
  const [changed,setChanged] = useState(false)
  const [epoch,setEpoch] = useState(0)
  const [file,setFile] = useState<'main'|'logic'>('main')
  const [saveState,setSaveState] = useState<'saved'|'unsaved'|'failed'>(draft.savedAt?'saved':'unsaved')
  const screen = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView|null>(null)
  const { frame, busy, ready, run: runPython, stop } = usePythonLabCases()
  const { id,title,gates,objectives } = lesson
  const { phase,gate } = draft
  const task = gates[gate]
  const teaching = phase==='recap'||phase==='demo'
  const work = phase==='gate'||phase==='practice'
  const code = teaching ? lesson.demo.source : phase==='gate' ? draft.codes[gate] : draft.practice
  const moduleSource = lesson.module && (teaching ? lesson.module.demo : phase==='gate'
    ? draft.modules?.[gate] ?? lesson.module.gates[gate] : draft.practiceModule ?? lesson.module.practice)
  const fields = lesson.fields.filter(field=>Object.hasOwn(phase==='gate'?task.cases[0].inputs:lesson.demo.inputs,field.key))
  const selected = observations[active]
  const gatePassed = phase==='gate'&&evaluated && observations.length===task.cases.length&&observations.every(item=>item.passed)
  const practiceReady = phase==='practice'&&changed && !!selected && !selected.error
  const error = problem || observations.find(item=>item.error)?.error || ''
  const mismatch = observations.some(item=>item.passed===false)
  const correction = error||mismatch ? pythonHintLayers(error||null,mismatch) : null
  const progress = phase==='practice'||phase==='summary'?gates.length:teaching?0:gate+Number(gatePassed)
  const headline = teaching ? phase==='recap'?'从上节课出发':'跟晓晓老师试一次' : phase==='gate'?task.title:phase==='practice'?'改成自己的作品':'我的作品已保存'
  const goalVoice = pythonUnitVoice(id,'objectives',objectives.join('。'))
  const hintClips = phase==='gate'?task.hints.map((text,i)=>pythonUnitVoice(id,`gate-${gate+1}/hint-${i+1}`,text)):[]
  const shell: StudioLesson = {
    lessonId:id,title,engine:'python',backHref:pythonUnitDetailHref(id),goal5:[objectives[0],lesson.story,objectives.at(-1)!,lesson.recap,headline],
    brief:lesson.story,step:headline,hints:[...task.hints],draftKey:draftKeyFor(id),
    judging:{stageRule:'读取真实 Python 输出',taskRule:'用例全部通过',knowledgeRule:'解释规则和结果',scopeLabel:'教学定向'},
    progress:{label:'关卡',current:gate+1,total:gates.length},
  }

  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      const saved = writeOwnerScoped(owner,keyFor(id),JSON.stringify({...draft,savedAt:new Date().toISOString()}))
      setSaveState(saved?'saved':'failed')
    },350)
    return ()=>clearTimeout(timer)
  },[draft,id,owner])

  function clearRun() { setObservations([]);setProblem('');setEvaluated(false);setChanged(false);setActive(0) }
  function move(next:Phase,nextGate=gate) {
    setDraft(prev=>({...prev,phase:next,gate:nextGate}));setPane('task');setHints(0);setHintsOpen(false);setPrediction('');setFile('main')
    if(next!=='summary')clearRun()
    screen.current?.scrollTo(0,0);stage.current?.scrollTo(0,0)
  }
  function updateCode(source:string) {
    if(!work || busy)return
    const logicFile = lesson.module
    setDraft(prev=>{
      if (file==='logic' && logicFile) {
        return phase==='practice' ? {...prev,practiceModule:source} :
          {...prev,modules:(prev.modules??logicFile.gates).map((item,index)=>index===gate?source:item)}
      }
      return phase==='practice'?{...prev,practice:source}:{...prev,codes:prev.codes.map((item,index)=>index===gate?source:item)}
    })
    setSaveState('unsaved');clearRun()
  }
  function save() {
    setSaveState(writeOwnerScoped(owner,keyFor(id),JSON.stringify({...draft,savedAt:new Date().toISOString()}))?'saved':'failed')
  }
  async function run(check=false) {
    if(busy||!ready||phase==='summary')return
    clearRun();setPane('result')
    try {
      const testing=phase==='gate'&&check
      const fixtures=testing?task.cases.map(item=>item.inputs):[readUnitInputs(fields,draft.fields)]
      const data=await runPython(code,{kind:'RUN_UNIT_CASES',fixtures,moduleSource})
      const results=data.map((result,i)=>{
        const expected=testing?task.cases[i].output:undefined
        return {...result,inputs:fixtures[i],expected,passed:expected===undefined?undefined:!result.error&&normalizeOutput(result.output)===expected}
      })
      const probe=lesson.module?.probe
      if(testing && probe && results.every(result=>result.passed)) {
        const [result]=await runPython(probe.source,{kind:'RUN_UNIT_CASES',fixtures:[fixtures[0]],moduleSource})
        if (result.error || normalizeOutput(result.output)!==probe.output) {
          results[0]={...results[0],passed:false,error:result.error??'logic.py 独立导入结果不符。检查导入时的输出与函数返回值。'}
        }
      }
      if(phase==='practice'&&!results[0].error&&results[0].output.trim()) {
        const current=normalizeOutput(results[0].output)
        if((code.trim()!==lesson.practice.starter.trim() || moduleSource!==lesson.module?.practice) &&
          (id!==UNIT_PROJECT_ID||isProjectOutput(fixtures[0],current))) {
          try {
            const [starter]=await runPython(lesson.practice.starter,{kind:'RUN_UNIT_CASES',fixtures,moduleSource:lesson.module?.practice})
            setChanged(!!starter.error||normalizeOutput(starter.output)!==current)
          } catch { setChanged(false) }
        }
      }
      setEvaluated(testing);setObservations(results);setActive(Math.max(0,results.findIndex(item=>item.passed===false)))
      stage.current?.scrollTo(0,0)
    } catch(e) {setProblem(e instanceof Error?e.message:'本次运行失败。请重试。')}
  }
  function finish() {
    if(!practiceReady||busy||!selected)return
    const source=exportUnitSource(selected.inputs,draft.practice)
    if(!writeOwnerScoped(owner,PRACTICE_STORAGE_PREFIX+id,JSON.stringify({source,passed:true,savedAt:new Date().toISOString()}))) {
      setProblem('无法保存到本机。请检查浏览器存储后重试。');return
    }
    move('summary')
  }
  function download() {
    try {downloadPythonFile(exportUnitSource(readUnitInputs(fields,draft.fields),draft.practice),id,lesson.module?'main.py':undefined)}
    catch(e) {setProblem(e instanceof Error?e.message:'请检查输入。')}
  }
  const alertText = busy?'Python 正在运行…':error?(problem||'程序报错，代码仍保留。'):gatePassed?'本关通过！说说哪一组输入最容易出错。':
    mismatch?'有结果和目标不同。找出第一条错例，改完再运行。':practiceReady?'你的规则改变了真实结果，可以保存作品。':observations.length?
      phase==='practice'?'换一种规则，用一个能看出变化的输入验证。':'运行完成。看看和你预测的一样吗？':'先猜猜结果，再运行。'
  const reveal = () => {setHints(value=>Math.min(value+1,task.hints.length));setHintsOpen(true)}
  const teachingCue = phase==='recap'?lesson.recap:lesson.concept
  const currentAudio = phase==='gate'?task.prompt:lesson.practice.prompt

  return <StudioShell lesson={shell} saveState={work?saveState:undefined} backLabel="课程详情"
    guide={{open:guideOpen,onToggle:()=>setGuideOpen(!guideOpen),panel:<PythonLessonGuide
      goals={objectives} goalVoice={goalVoice} knowledge={[{term:'本课口诀',explanation:lesson.concept}]}
      levels={gates.map((g,i)=>({title:g.title,status:i<progress?'completed':!teaching&&i===gate?'current':'upcoming'}))}
      hints={hintClips} hintsOpen={hintsOpen} visibleHintCount={hints} onRevealHint={reveal} onToggleHints={()=>setHintsOpen(!hintsOpen)} onClose={()=>setGuideOpen(false)} />}}
    shellControl={{run:()=>void run(), stop:()=>stop(), save, running:busy, saveState, judgment:null, topbar:{showGoal:false,showHelp:false}}}>
    <div className={weather.body} ref={screen} data-testid="p0-unit-classroom" data-phase={phase} data-lesson={id}>
      <iframe ref={frame} src="/python-lab-sandbox.html" sandbox="allow-scripts" title="隔离 Python 执行器" hidden />
      <div className={weather.lessonProgress}><span>{teaching?'先观察':phase==='gate'?`第 ${gate+1} / ${gates.length} 关`:phase==='practice'?'独立练习':'课程总结'}</span><strong>{headline}</strong>
        <progress aria-label="关卡完成进度" max={gates.length} value={progress}/></div>
      <nav className={weather.tabs} aria-label="课堂分区">{tabs.map(([value,label])=><button type="button" key={value} onClick={()=>setPane(value)} aria-pressed={pane===value} data-testid={`p0-unit-tab-${value}`}>{label}</button>)}</nav>
      <div className={weather.workspace} data-pane={pane}>
        <section className={`${weather.card} ${weather.task}`} data-pane-region="task" aria-label="当前任务">
          <div className={weather.teacher}><Image src={P0_U2_L01_TEACHER_IMAGE} alt="晓晓老师" width={54} height={60} unoptimized/><b>晓晓老师</b></div><h2>{headline}</h2>
          {teaching ? <>
            <p>{teachingCue}</p><ReadAloudButton {...pythonUnitVoice(id,phase==='recap'?'recap':'demo',teachingCue)} label={phase==='recap'?'听上节回顾':'听老师讲解'} testId="p0-unit-intro-audio" />
            {phase==='recap'?<><h3>本节目标</h3><ul className={styles.list}>{objectives.map(goal=><li key={goal}>{goal}</li>)}</ul>
              <ReadAloudButton {...goalVoice} label="听目标" testId="p0-unit-goals-audio"/>
              <p>{lesson.story}</p><ReadAloudButton {...pythonUnitVoice(id,'opening',lesson.story)} label="听本节故事" testId="p0-unit-story-audio"/></>:<>
              <p>运行示范前，先猜一猜它会输出什么。</p>
              {id.startsWith('P0-U3-') && <label className={styles.guessInput}>我的预测（可选）
                <input value={prediction} maxLength={100} onChange={event=>setPrediction(event.target.value)} disabled={busy} data-testid="p0-unit-prediction" />
              </label>}
            </>}
            <button type="button" className="kc-action-surface" data-testid="p0-unit-continue" disabled={busy} onClick={()=>move(phase==='recap'?'demo':'gate')}>{phase==='recap'?'跟老师试一试':'我来编程'}</button>
          </>:phase==='summary'?<>
            <p>{lesson.summary}</p><ReadAloudButton {...pythonUnitVoice(id,'completion',lesson.summary)} label="听完成回顾" testId="p0-unit-complete-audio"/>
            <p>接下来：{lesson.next.title}</p><ReadAloudButton {...pythonUnitVoice(id,'next',`接下来，${lesson.next.title}。`)} label="听下一课预告" testId="p0-unit-next-audio"/>
            <Link className={weather.secondary} href={isPythonUnitProject(lesson.next.id) ? pythonUnitClassroomHref(lesson.next.id) : pythonUnitDetailHref(lesson.next.id)}>看看下一步</Link>
            <button type="button" className={weather.secondary} onClick={download}>{lesson.module?'下载 main.py':'下载我的程序'}</button>
            {moduleSource!==undefined && <button type="button" className={weather.secondary} onClick={()=>downloadPythonFile(moduleSource,id,'logic.py')}>下载 logic.py</button>}
            <Link className={weather.secondary} href="/learn/portfolio?view=local">本机作品夹</Link>
            <button type="button" className={weather.secondary} onClick={()=>move('practice')}>继续修改</button>
          </>:<>
            <p>{currentAudio}</p><ReadAloudButton {...pythonUnitVoice(id,phase==='gate'?`gate-${gate+1}/task`:'practice',currentAudio)} label="听任务" testId="p0-unit-task-audio"/>
            {phase==='gate'&&!guideOpen&&<>
              <button type="button" className={weather.secondary} aria-expanded={hintsOpen} onClick={()=>!hintsOpen?(hints?setHintsOpen(true):reveal()):hints<task.hints.length?reveal():setHintsOpen(false)}>{hintsOpen?(hints===task.hints.length?'收起提示':`看第 ${hints+1} 层提示`):hints?'展开已看提示':'看第 1 层提示'}</button>
              {hintsOpen&&<ol className={weather.hints}>{hintClips.slice(0,hints).map((clip,i)=><li key={clip.audioKey}>{clip.text}<ReadAloudButton {...clip} label="听提示" testId={`p0-unit-hint-${i+1}-audio`}/></li>)}</ol>}
            </>}
          </>}
          <button type="button" className={`${weather.secondary} ${weather.phoneOnly}`} onClick={()=>setPane('code')}>{work?'去写代码':'看 Python 代码'}</button>
        </section>
        <section className={`${weather.card} ${weather.editor}`} data-pane-region="code" aria-label="代码编辑">
          <div className={weather.bar}>
            {lesson.module ? <div role="group" aria-label="程序文件" className={weather.quickTemps}>{(['main','logic'] as const).map(name =>
              <button type="button" key={name} data-testid={`p0-unit-file-${name}`} aria-pressed={file===name} className={weather.secondary}
                onClick={()=>setFile(name)} disabled={busy}>{name}.py</button>)}</div> : <h2>main.py</h2>}
            <span>{teaching?'教师示范 · Python 3':'Python 3'}</span>
          </div>
          <PythonCodeEditor key={`${teaching?'teacher':phase}-${gate}-${epoch}-${file}`} initial={file==='logic'?moduleSource??'':code} editorRef={editor} onChange={updateCode} syncInitial={false} readOnly={!work||busy}/>
          <div className={weather.controls}>
            {phase!=='summary'&&(busy?<button type="button" className={weather.secondary} onClick={()=>stop()}>停止运行</button>:
              <button type="button" className="kc-action-surface" data-testid="p0-unit-run" disabled={!ready} onClick={()=>void run(phase==='gate')}>{teaching?'运行示范':phase==='gate'?'检查本关':'运行我的作品'}</button>)}
            {work&&<><button type="button" className={weather.secondary} onClick={save}>保存草稿</button>
              <button type="button" className={weather.secondary} disabled={busy} onClick={()=>{updateCode(file==='logic' && lesson.module ? (phase==='gate'?lesson.module.gates[gate]:lesson.module.practice) : (phase==='gate'?task.starter:lesson.practice.starter));setEpoch(value=>value+1)}}>恢复初始代码</button></>}
          </div>
        </section>
        <section className={weather.card} data-pane-region="result" aria-label="实验与运行结果">
          <div className={weather.bar}><h2>实验舞台</h2>{gatePassed&&<span className={weather.passed}>本关通过</span>}</div>
          <div className={weather.results} ref={stage}>
            <PythonUnitStage theme={lesson.theme} result={selected}/>
            {phase!=='summary'&&<fieldset className={styles.inputs} disabled={busy}><legend>实验输入</legend>
              {fields.map(field=><label key={field.key}>{field.label}<input type={field.kind==='number'?'number':'text'} maxLength={160}
                value={draft.fields[field.key]??''} data-testid={`p0-unit-input-${field.key}`} onChange={event=>{const value=event.target.value;setDraft(prev=>({...prev,fields:{...prev.fields,[field.key]:value}}));clearRun()}}/></label>)}
              {!busy&&<button type="button" className={weather.secondary} data-testid="p0-unit-experiment" disabled={!ready} onClick={()=>void run()}>运行这组输入</button>}
            </fieldset>}
            {observations.length>1&&<div className={weather.quickTemps} aria-label="查看用例结果">{observations.map((item,i)=><button type="button" className={weather.secondary} key={i} aria-pressed={active===i} onClick={()=>setActive(i)}>用例 {i+1}{item.passed===true?' ✓':item.passed===false?' · 修正':''}</button>)}</div>}
            {selected&&<p className={styles.caseLabel}>{unitInputLabel(selected.inputs,lesson.fields)}</p>}
            {phase==='demo' && selected && prediction.trim() && <p className={styles.caseLabel}>我的预测：{prediction}</p>}
            <p role="status" data-testid="p0-unit-feedback">{alertText}</p>
            {selected?.expected!==undefined&&selected.passed===false&&<p>目标输出：{selected.expected||'无输出'}</p>}
            <details className={weather.correction}><summary>Python 标准输出</summary><pre className={weather.stdout} data-testid="p0-unit-stdout">{selected?.error||selected?.output||error||(selected?'（无输出）':'等待运行')}</pre></details>
            {correction&&<details className={weather.correction}><summary>如何修复</summary><ol>{correction.layers.map((text,i)=><li key={text}>{text}
              <ReadAloudButton text={text} speaker="xiaoxiao" staticOnly audioKey={`python-shared/error-hint-${correction.kind}-${i+1}`} label="听错因提示" testId={`p0-unit-error-${i+1}-audio`}/></li>)}</ol></details>}
          </div>
          <div className={`${weather.controls} ${weather.stageActions}`}>
            {busy&&<button type="button" className={weather.secondary} data-testid="p0-unit-stop" onClick={()=>stop()}>停止运行</button>}
            <button type="button" className={`${weather.secondary} ${weather.phoneOnly}`} onClick={()=>setPane('code')}>返回代码</button>
            {phase==='gate'&&<button type="button" className="kc-action-surface" data-testid="p0-unit-next" disabled={!gatePassed||busy} onClick={()=>gate===gates.length-1?move('practice'):move('gate',gate+1)}>{gate===gates.length-1?'去独立练习':'下一关'}</button>}
            {phase==='practice'&&<button type="button" className="kc-action-surface" data-testid="p0-unit-finish" disabled={!practiceReady||busy} onClick={finish}>保存作品并总结</button>}
          </div>
        </section>
      </div>
    </div>
  </StudioShell>
}
