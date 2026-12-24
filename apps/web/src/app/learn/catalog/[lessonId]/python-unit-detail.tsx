import Link from 'next/link'
import type { PythonUnitLesson } from '@/features/python-lab/p0-u2-unit-model'
import { isPythonUnitProject, pythonP1ArtLessons, pythonP1CaveLessons, pythonU3Lessons, pythonU4Lessons, pythonUnitClassroomHref, pythonUnitDetailHref } from '@/features/python-lab/p0-u2-unit-catalog'
import { unitStageTitles } from '@/features/python-lab/python-unit-stage'
import styles from './p0-u2-l01-detail.module.css'

const examples = {
  guess: '换一个答案，程序会告诉你猜大了、猜小了，还是猜中了。',
  stars: '给星星树选一个高度，每加一行，就多一颗星。',
  scores: '换一组积分卡，看看总分是怎样一笔一笔加出来的。',
  lock: '用虚构口令卡试一试，看看程序是不是在第三次之后停下。',
  draw: '换一组虚构任务卡，运行后看看抽中了哪张卡。',
  text: '自己写一句读书笔记，运行后查看原句、去掉两头空白的文字和实际字符数。',
  packing: '给旅行背包添一盏手电，观察程序怎样安全取出一件东西。',
  words: '准备几张单词卡，试试大写、小写和不在词库里的单词。',
  'team-scores': '给一个小组加分，运行后核对其余小组的积分是否保持原样。',
  dictionary: '用自己写入的释义回答查询，并给未知词一条友好提示。',
  library: '从自己的书架借一本书。看程序记录借出、拒绝重复借阅，再处理归还。',
  greeting: '给欢迎牌传入不同的虚构昵称，看看函数交回的问候语。',
  calculator: '换一份积分清单，运行后核对总分和原来卡片。',
  validation: '轮流输入数字和文字，观察程序如何处理不合格输入。',
  modules: '在 logic.py 定义规则，在 main.py 导入并运行。',
  tasks: '添加、完成及查看虚构任务，比较操作后任务板的变化。',
  profile: '用三个自选项创作一张虚构人物的名片。',
  geometry: '让 Python 输出坐标、线段和图形，在画布上检验作品。',
  cave: '提交探险指令，观察实际路径、背包和游戏状态。',
}

export function PythonUnitDetail({ lesson, preview }: { lesson: PythonUnitLesson; preview: boolean }) {
  const stringsUnit = lesson.id.startsWith('P0-U3-')
  const functionsUnit = lesson.id.startsWith('P0-U4-')
  const artUnit = lesson.id.startsWith('P1-U1-')
  const caveUnit = lesson.id.startsWith('P1-U2-')
  const p1Unit = artUnit || caveUnit
  const unitNumber = artUnit ? 1 : functionsUnit ? 4 : stringsUnit ? 3 : 2
  const unitTitle = artUnit ? 'Turtle 视觉艺术' : caveUnit ? '交互式文本游戏' : functionsUnit ? '函数与项目' : stringsUnit ? '字符串与集合' : '分支与循环'
  return <div className={`kc-v2h ${styles.detail}`} data-testid="course-detail" data-lesson-id={lesson.id}>
    <Link className={`kc-v2h-sub-action ${styles.back}`} href={`/learn/catalog?track=${p1Unit?'P1':'P0'}&unit=${unitNumber}`}>← 返回 Python 课程</Link>
    <section className={`kc-v2h-panel ${styles.hero}`}>
      <div className={styles.intro}><p className={styles.unit}>Python · {unitTitle}</p><h1>{lesson.title}</h1><p className={styles.story}>{lesson.story}</p>
        <p className={styles.duration}>预计 {lesson.minutes} 分钟</p>
        {preview ? <Link className={`kc-v2h-btn ${styles.entry}`} href={pythonUnitClassroomHref(lesson.id)} data-testid="p0-unit-classroom-entry">进入 Python 课堂 →</Link> : <p>课堂还在准备中，可以先看看挑战路线。</p>}
      </div>
      <section className={`kc-v2h-panel ${styles.panel}`} aria-label="作品预览"><p className={styles.unit}>作品预览</p><h2>{unitStageTitles[lesson.theme]}</h2><p>{examples[lesson.theme]}</p><p>{lesson.concept}</p></section>
    </section>
    <div className={styles.panels}>
      <section className={`kc-v2h-panel ${styles.panel}`}><h2>这一课你会学到</h2><ul className={styles.goals}>{lesson.objectives.map(goal=><li key={goal}>{goal}</li>)}</ul><p>开始前，先回想：{lesson.recap}</p></section>
      <section className={`kc-v2h-panel ${styles.panel}`}><h2>挑战路线</h2><ol className={styles.route}>{lesson.gates.map((gate,index)=><li key={gate.title} className={styles.challenge}><span className={styles.step}>{index+1}</span><div><strong>{gate.title}</strong><p>{gate.prompt}</p></div></li>)}</ol><p>最后，自己改规则、试输入，把程序变成自己的作品。</p></section>
    </div>
    {p1Unit ? <nav className={`kc-v2h-panel ${styles.panel}`} aria-label="单元课程入口"><h2>这个单元</h2><ul className={styles.goals}>
      {(artUnit?pythonP1ArtLessons:pythonP1CaveLessons).filter(item=>!isPythonUnitProject(item.id)||preview).map(item=><li key={item.id}>
        <Link href={isPythonUnitProject(item.id)?pythonUnitClassroomHref(item.id):pythonUnitDetailHref(item.id)}>{isPythonUnitProject(item.id)?'单元项目：':''}{item.title}</Link>
      </li>)}
    </ul></nav> : functionsUnit ? <nav className={`kc-v2h-panel ${styles.panel}`} aria-label="前后课程"><ul className={styles.goals}>
      <li><Link href="/learn/catalog/P0-U3-L06">先修课：图书馆借阅助手</Link></li>
      {(!isPythonUnitProject(lesson.next.id)||preview)&&<li><Link href={isPythonUnitProject(lesson.next.id)?pythonUnitClassroomHref(lesson.next.id):pythonUnitDetailHref(lesson.next.id)}>下一步：{lesson.next.title}</Link></li>}
      {pythonU4Lessons.filter(item=>!isPythonUnitProject(item.id)||preview).map(item=><li key={item.id}>
        <Link href={isPythonUnitProject(item.id)?pythonUnitClassroomHref(item.id):pythonUnitDetailHref(item.id)}>{isPythonUnitProject(item.id)?'单元项目：':''}{item.title}</Link>
      </li>)}
    </ul></nav> : stringsUnit ? <nav className={`kc-v2h-panel ${styles.panel}`} aria-label="字符串与集合课程入口">
      <h2>这个单元</h2><ul className={styles.goals}>{pythonU3Lessons.filter(item => !isPythonUnitProject(item.id) || preview).map(item =>
        <li key={item.id}><Link href={isPythonUnitProject(item.id) ? pythonUnitClassroomHref(item.id) : pythonUnitDetailHref(item.id)}>
          {isPythonUnitProject(item.id) ? `单元项目：${item.title}` : item.title}
        </Link></li>)}</ul>
      {lesson.id.endsWith('L01') && <Link href="/learn/catalog/P0-U2-L06">先修课：制作幸运抽奖器</Link>}
    </nav> : <nav className={`kc-v2h-panel ${styles.panel}`} aria-label="分支与循环课程入口"><h2>这个单元</h2><ul className={styles.goals}>
      <li><Link href="/learn/catalog/P0-U2-L01">判断今天穿什么</Link></li>
      <li><Link href="/learn/catalog/P0-U2-L02">猜数字小游戏</Link></li>
      <li><Link href="/learn/catalog/P0-U2-L03">用循环画星星</Link></li>
      <li><Link href="/learn/catalog/P0-U2-L04">计算累计积分</Link></li>
      <li><Link href="/learn/catalog/P0-U2-L05">密码尝试规则</Link></li>
      <li><Link href="/learn/catalog/P0-U2-L06">制作幸运抽奖器</Link></li>
      {preview&&<li><Link href="/learn/practice/unit/P0-U2">单元项目：制作幸运抽奖器</Link></li>}
    </ul>{lesson.next.id!=='P0-U2-PROJECT'&&<Link href={pythonUnitDetailHref(lesson.next.id)}>下一步：{lesson.next.title}</Link>}</nav>}
  </div>
}
