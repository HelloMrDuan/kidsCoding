import Link from 'next/link'

import { WeatherIllustration } from '@/components/python-lab/WeatherIllustration'
import { P0_U2_L01_ID, P0_U2_L01_TITLE, WEATHER_GATES } from '@/features/python-lab/p0-u2-l01-lesson'

import styles from './p0-u2-l01-detail.module.css'

const challenges = [
  { title: WEATHER_GATES[0].title, description: '试试 9°C 和 10°C，看看什么时候该穿厚外套。' },
  { title: WEATHER_GATES[1].title, description: '加上薄外套和短袖的规则，让程序会选三种衣服。' },
  { title: WEATHER_GATES[2].title, description: '找出 25°C 选错衣服的原因，改完再用两个温度试一试。' },
]

export function P0U2L01Detail({ showPythonPreview }: { showPythonPreview: boolean }) {
  return (
    <div className={`kc-v2h ${styles.detail}`} data-testid="course-detail" data-lesson-id={P0_U2_L01_ID}>
      <Link className={`kc-v2h-sub-action ${styles.back}`} href="/learn/catalog?track=P0&unit=2">
        <span aria-hidden="true">←</span> 返回 Python 课程
      </Link>

      <section className={`kc-v2h-panel ${styles.hero}`} data-testid="course-detail-hero">
        <div className={styles.intro}>
          <p className={styles.unit}>Python · 条件与循环 · 第 1 课</p>
          <h1>{P0_U2_L01_TITLE}</h1>
          <p className={styles.story}>
            出门前看一眼温度计。9°C 要穿厚外套，那 10°C 呢？写一段 Python，让小朋友按你的规则选衣服。
          </p>
          <p className={styles.duration}>
            <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
              <circle cx="10" cy="10" r="7.25" />
              <path d="M10 5.75V10L13 11.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            预计 36 分钟
          </p>
          <p className={styles.story}>开始前，先会用变量记住一个值，并用 <code>print</code> 打印。可以回顾 <Link className="kc-v2h-sub-action" href="/learn/catalog/P0-U1-L06">个人名片生成器</Link>。</p>
          {showPythonPreview ? (
            <Link
              className={`kc-v2h-btn ${styles.entry}`}
              href={`/learn/python-lab/${P0_U2_L01_ID}`}
              data-testid="p0-classroom-preview-entry"
            >
              进入 Python 课堂 <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <p className={styles.unavailable}>课堂准备中，可以先看看作品示例和挑战路线。</p>
          )}
        </div>

        <figure className={styles.sample} data-testid="course-detail-scene">
          <div className={styles.scene}>
            <WeatherIllustration className={styles.art} temperature={9} outfit="coat" />
            <span className={styles.sampleTag}>作品示例</span>
          </div>
          <figcaption className={styles.caption}>
            <div>
              <strong>我的穿衣小助手</strong>
              <p>程序建议穿厚外套。</p>
            </div>
            <span className={styles.reading}>输入 9°C</span>
          </figcaption>
        </figure>
      </section>

      <div className={styles.panels}>
        <section className={`kc-v2h-panel ${styles.panel}`} data-testid="course-detail-goals">
          <h2>这一课你会学到</h2>
          <ul className={styles.goals}>
            <li>用 <code>if</code> 判断气温是不是低于 10°C。</li>
            <li>用 <code>elif</code> 和 <code>else</code> 给不同温度安排不同的衣服。</li>
            <li>用 9°C、10°C、24°C 和 25°C 检查温度交界处的结果。</li>
            <li>自己改一条选衣规则，再运行看看会发生什么。</li>
          </ul>
        </section>

        <section className={`kc-v2h-panel ${styles.panel}`} data-testid="course-detail-route">
          <h2>三关挑战路线</h2>
          <ol className={styles.route}>
            {challenges.map(({ title, description }, index) => (
              <li key={title} className={styles.challenge}>
                <span className={styles.step} aria-hidden="true">{index + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <nav className={`kc-v2h-panel ${styles.panel}`} aria-label="分支与循环其他课程">
        <h2>接着学分支与循环</h2>
        <ul className={styles.goals}>
          <li><Link href="/learn/catalog/P0-U2-L02">猜数字小游戏</Link></li>
          <li><Link href="/learn/catalog/P0-U2-L03">用循环画星星</Link></li>
          <li><Link href="/learn/catalog/P0-U2-L04">计算累计积分</Link></li>
          <li><Link href="/learn/catalog/P0-U2-L05">密码尝试规则</Link></li>
          <li><Link href="/learn/catalog/P0-U2-L06">制作幸运抽奖器</Link></li>
        </ul>
      </nav>
    </div>
  )
}
