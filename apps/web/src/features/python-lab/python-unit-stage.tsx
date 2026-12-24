import type { UnitField, UnitInputs, UnitTheme } from './p0-u2-unit-model'
import type { TemperatureResult } from './use-temperature-python'
import styles from './python-unit-lab.module.css'
import { PythonDrawingStage } from './python-drawing-stage'

export type UnitObservation = TemperatureResult & { inputs: UnitInputs; expected?: string; passed?: boolean }

export const unitStageTitles: Record<UnitTheme, string> = {
  guess: '森林侦探的猜数字台', stars: '星星画板', scores: '小组积分板', lock: '星门挑战台', draw: '任务卡抽选台', text: '读书角字数台',
  packing: '旅行背包', words: '词库侦探', 'team-scores': '小组积分牌', dictionary: '我的迷你词典', library: '图书角借阅台', greeting: '班级欢迎牌',
  calculator: '分数计算器', validation: '积分输入检查站', modules: '两份文件的计分台', tasks: '校园任务板', profile: '我的兴趣名片', geometry: 'Python 绘图台', cave: '洞穴探险台',
}

export function unitInputLabel(inputs: UnitInputs, fields: readonly UnitField[]) {
  return Object.entries(inputs).map(([key,value]) => `${fields.find(field => field.key === key)?.label ?? key}：${Array.isArray(value) ? value.join('、') || '空' : value || (value === 0 ? 0 : '空')}`).join(' · ')
}

function ResultMap({ label, value }: { label: string; value: unknown }) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const rows = Object.entries(value)
  return <section aria-label={label}>
    <h3>{label}</h3>
    {rows.length ? <dl className={styles.entries}>{rows.map(([key,item]) => <div key={key}><dt>{key}</dt><dd>{String(item)}</dd></div>)}</dl> : <p>空</p>}
  </section>
}

export function PythonUnitStage({ theme, result }: { theme: UnitTheme; result?: UnitObservation }) {
  const output = result?.error ? '' : result?.output.trimEnd() ?? ''
  const lines = output ? output.split('\n') : []
  const states = result?.states ?? []
  const totals = states.flatMap((row, index) => typeof row.state.total === 'number' && row.state.total !== states[index - 1]?.state.total ? [row.state.total] : [])
  const last = states.at(-1)?.state
  const used = typeof last?.used === 'number' ? last.used : typeof last?.tries === 'number' ? last.tries : undefined
  const left = typeof last?.remaining === 'number' ? last.remaining : used !== undefined ? 3 - used : undefined
  const pool = Array.isArray(last?.pool) ? last.pool : Array.isArray(last?.cards) ? last.cards : undefined
  const stars = lines.length > 0 && lines.every(line => /^\*{1,20}$/.test(line)) && lines.length <= 20
  const libraryAction = /^(借阅成功|已借出|归还成功|尚未借出|没有这本书|无效操作)(?=$|\s|[：:，,])/

  return <figure className={styles.stage} data-testid="p0-unit-stage" data-theme={theme} data-state={result?.error ? 'error' : output ? 'ran' : result ? 'empty' : 'waiting'}>
    <figcaption>{unitStageTitles[theme]}</figcaption>
    {theme === 'text' && result && !result.error ? <>
      <div className={styles.textReadings}>
        <div><span>原句</span><code>{JSON.stringify(result.inputs.text ?? '')}</code></div>
        {typeof last?.cleaned === 'string' && <div><span>程序清理后的文字</span><code>{JSON.stringify(last.cleaned)}</code></div>}
        <div><span>Python 实际输出</span><output>{output || '（无输出）'}</output></div>
      </div>
    </> : !output ? <p>{result?.error ? '这次程序出错了。看下方的提示再试试。' : result ? '这次运行没有输出。' : '先预测，再运行看看。'}</p> : <>
      {theme === 'guess' && <div className={styles.guess}><span>这次猜</span><b>{String(result?.inputs.guess ?? result?.inputs.text ?? '—')}</b><strong>{lines[0]}</strong></div>}
      {theme === 'stars' && (stars ? <ol className={styles.stars} aria-label="Python 输出的星星图案">{lines.map((line,index)=><li key={index}>
        <span aria-hidden="true">{'★'.repeat(line.length)}</span><span className={styles.starCount}>第 {index + 1} 行 · {line.length} 颗</span>
      </li>)}</ol> : <pre>{output}</pre>)}
      {theme === 'scores' && <><strong className={styles.resultHeadline}>{totals.length ? `总分 ${totals.at(-1)}` : /^-?\d+$/.test(output) ? `结果 ${output}` : '本次得分'}</strong>
        {totals.length ? <ol className={styles.tiles} data-testid="p0-unit-totals">{totals.map((total,index)=><li key={index}>{index===0?'起点':`第 ${index} 次变化`}<b>{total}</b></li>)}</ol> : <ul className={styles.tiles}>{lines.map((line,index)=><li key={index}><b>{line}</b></li>)}</ul>}
      </>}
      {theme === 'lock' && <><strong className={styles.resultHeadline}>{lines[0]}</strong>
        {used !== undefined ? <p>用了 {used} 次{left !== undefined && left >= 0 ? `，还剩 ${left} 次` : ''}。</p> : lines.length > 1 && <ol className={styles.tiles}>{lines.map((line,index)=><li key={index}><b>{line}</b></li>)}</ol>}
      </>}
      {theme === 'draw' && <><strong className={styles.resultHeadline}>{lines[0] === '请先添加任务' ? '卡池为空' : '本次输出的任务卡'}</strong>
        <ol className={styles.tiles}>{lines.map((line,index)=><li key={index}><b>{line}</b></li>)}</ol>
        {pool && <p data-testid="p0-unit-draw-pool">剩余卡池：{pool.join('、') || '空'}</p>}
      </>}
      {theme === 'packing' && <>
        <p>{lines.filter(line=>/^(加入后|整理后)\s+\d+$/.test(line)).join(' · ') || lines[0]}</p>
        {Array.isArray(last?.packing) && <ul className={styles.tiles} aria-label="实际背包清单" data-testid="u3-packing-items">
          {last.packing.map((item,index)=><li key={index}><b>{item}</b></li>)}
        </ul>}
      </>}
      {theme === 'words' && <div className={styles.textReadings}>
        <div><span>查找</span><code>{JSON.stringify(result?.inputs.query ?? '')}</code></div>
        {typeof last?.cleaned === 'string' && <div><span>整理后的单词</span><code>{JSON.stringify(last.cleaned)}</code></div>}
        <div><span>查找结果</span><output>{output}</output></div>
      </div>}
      {theme === 'team-scores' && <><p>{lines[0]}</p><ResultMap label="各组实际得分" value={last?.scores}/></>}
      {theme === 'dictionary' && <><p>{lines.filter(line=>line.startsWith('查询 ')).at(-1) ?? '本次写入的词条'}</p><ResultMap label="词典中的条目" value={last?.dictionary}/></>}
      {theme === 'greeting' && <div className={styles.textReadings}>
        <div><span>输入的昵称</span><code>{JSON.stringify(result?.inputs.nickname ?? '')}</code></div>
        <div><span>欢迎牌的实际输出</span><output>{output}</output></div>
      </div>}
      {theme === 'tasks' && <><ResultMap label="任务的实际状态" value={last?.task_status}/>
        <ul className={styles.tiles} aria-label="运行记录">{lines.map((line,index)=><li key={index}><b>{line}</b></li>)}</ul></>}
      {theme === 'calculator' && <><strong className={styles.resultHeadline}>本次计算</strong><p data-testid="p0-unit-calculator-output">{output}</p></>}
      {theme === 'validation' && <div className={styles.textReadings}><div><span>原输入</span><code>{JSON.stringify(result?.inputs.raw_score ?? '')}</code></div>
        <div><span>Python 的处理结果</span><output>{output}</output></div></div>}
      {theme === 'modules' && <><strong className={styles.resultHeadline}>main.py 的实际输出</strong><pre>{output}</pre></>}
      {theme === 'geometry' && <PythonDrawingStage stdout={output}/>}
      {theme === 'cave' && <>
        <ResultMap label="探险状态" value={last && Object.fromEntries([
          ['地点', last.route ?? last.room], ['结局', last.ending], ['生命', last.hp ?? last.player_hp],
          ['怪物生命', last.monster_hp], ['回合', last.turns ?? last.rounds],
          ['背包', (Array.isArray(last.inventory) ? last.inventory : Array.isArray(last.backpack) ? last.backpack : undefined)?.join('、')],
        ].filter(([,value]) => value!==undefined).map(([key,value]) => [key,value==='' ? '空' : value]))}/>
        <ol className={styles.tiles} aria-label="Python 探险记录">{lines.map((line,index)=><li key={index}>{line}</li>)}</ol>
      </>}
      {theme === 'profile' && <div className={styles.textReadings} aria-label="程序生成的名片">{lines.map((line,index)=><div key={index}><b>{line}</b></div>)}</div>}
      {theme === 'library' && <>
        <ResultMap label="书架的实际状态" value={last?.book_status}/>
        <ol className={styles.tiles} aria-label="借还记录">{lines.filter(line=>libraryAction.test(line)).map((line,index)=><li key={index}>第 {index+1} 次<b>{line}</b></li>)}</ol>
        {lines.some(line=>!libraryAction.test(line)) && <ul className={styles.tiles} aria-label="运行补充信息">
          {lines.filter(line=>!libraryAction.test(line)).map((line,index)=><li key={index}><b>{line}</b></li>)}
        </ul>}
      </>}
    </>}
  </figure>
}
