/**
 * OPS-058: regenerate `docs/roadmap/OPS-058-step-matrix.md` from the real
 * course/coach data, never from hand-maintained table rows.
 *
 * Normal test run: compares the checked-in matrix with freshly generated text.
 * Regenerate after changing any lesson/coach data:
 *   OPS058_WRITE_MATRIX=1 npx vitest run scripts/ops-058-matrix-gen.test.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { launchLessons } from '@/content/curriculum/launch-lessons'
import { buildEventCoach, eventDomain } from '@/features/lessons/event-v3/event-v3-coach'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { buildGridCoach, gridDomain } from '@/features/lessons/grid-v3/grid-v3-coach'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'
import { buildLaunchCoach } from '@/features/lessons/launch-v3/launch-v3-coach'
import { getLaunchV3Lesson, LAUNCH_V3_LESSON_IDS } from '@/features/lessons/launch-v3/launch-v3-lessons'
import { STEP_COACH_LABEL, type StepCoach, type StepCoachKind } from '@/features/lessons/workspace/step-coach'

const MATRIX_PATH = path.resolve(process.cwd(), '../../docs/roadmap/OPS-058-step-matrix.md')

/** Lesson-level knowledge for the launch engine, whose data has goals but no concept field. */
const LAUNCH_KNOWLEDGE: Record<string, string> = {
  'lesson-02-forest-greeting': '出场后说欢迎的话（开始 → 移动 → 对白）',
  'lesson-03-forest-story': '走到角色身边再打招呼（移动与对白组合）',
  'lesson-04-meadow-scene': '场景切换（森林 → 草地）',
  'lesson-05-meadow-order': '多场景按顺序发生（出发 → 转场 → 再移动）',
  'lesson-06-meadow-story': '把出发、转场、移动与对白连成旅行故事',
  'lesson-07-garden-click': '“被点击时”触发（点击后才飞）',
  'lesson-08-garden-dialogue': '点击后先飞再说话（动作顺序）',
  'lesson-09-garden-story': '用重复与对白编排互动表演',
  'lesson-10-second-friend': '切换角色后动作只归当前角色',
  'lesson-11-duo-rehearsal': '对白归属（说话只归当前角色）',
  'lesson-12-graduation-show': '重复只作用于当前角色 + 双目标到达',
}

/** Concrete knowledge actually reused by each launch lesson, from its step goals. */
const LAUNCH_REUSE: Record<string, string> = {
  'lesson-02-forest-greeting': '开始积木 + 向右移动 100 步的出场顺序',
  'lesson-03-forest-story': '出场动作之后接一句对白',
  'lesson-04-meadow-scene': '移动与对白按顺序组合',
  'lesson-05-meadow-order': '森林 → 草地的场景切换',
  'lesson-06-meadow-story': '多场景按顺序发生的旅行',
  'lesson-07-garden-click': '出发、转场、移动与对白的故事顺序',
  'lesson-08-garden-dialogue': '“被点击时”触发的一次飞行',
  'lesson-09-garden-story': '点击后先飞再说的动作顺序',
  'lesson-10-second-friend': '点击触发的互动动作顺序',
  'lesson-11-duo-rehearsal': '切换角色后动作只归当前角色',
  'lesson-12-graduation-show': '切换后对白只归小熊',
}

const GOAL_BY_KIND: Record<StepCoachKind, string> = {
  learn: '观察“程序—结果”的因果关系，先说预测再运行',
  review: '先运行再比较，说出和上一关的相同与不同',
  apply: '把本关知识点迁移到新目标，按顺序搭出可运行的方案',
  solo: '独立规划顺序、运行自检并定位差距，不直接给完整程序',
  debug: '先观察错误现象，再定位原因并修复（先运行、后修改）',
  create: '在真实判定内自主选择目标或动作，设计多种可行方案',
}

type StepRow = { id: string; title: string; coach: StepCoach }
type CourseRow = {
  id: string
  title: string
  unit: string
  engineLabel: '网格' | '事件' | '启蒙'
  adapter: 'GridRunAdapter' | 'EventRunAdapter' | 'LaunchRunAdapter'
  concept: string
  domain: string
  steps: StepRow[]
}

function unitOf(id: string): string {
  return id.startsWith('lesson-') ? 'launch' : id.slice(0, 5)
}

function sortUnitIds(ids: string[]): string[] {
  return [...ids].sort((a, b) => {
    const aNumber = Number(a.match(/L(\d+)$/)?.[1] ?? a.match(/lesson-(\d+)/)?.[1] ?? 0)
    const bNumber = Number(b.match(/L(\d+)$/)?.[1] ?? b.match(/lesson-(\d+)/)?.[1] ?? 0)
    return aNumber - bNumber
  })
}

function buildCourses(): CourseRow[] {
  const grid = GRID_V3_LESSON_IDS.map((id) => {
    const lesson = getGridV3Lesson(id)!
    return {
      id,
      title: lesson.title,
      unit: unitOf(id),
      engineLabel: '网格' as const,
      adapter: 'GridRunAdapter' as const,
      concept: lesson.concept,
      domain: gridDomain(lesson),
      steps: lesson.steps.map((step, index) => ({
        id: step.id,
        title: step.title,
        coach: buildGridCoach(lesson, step, index),
      })),
    }
  })
  const event = EVENT_V3_LESSON_IDS.map((id) => {
    const lesson = getEventV3Lesson(id)!
    return {
      id,
      title: lesson.title,
      unit: unitOf(id),
      engineLabel: '事件' as const,
      adapter: 'EventRunAdapter' as const,
      concept: lesson.concept,
      domain: eventDomain(lesson),
      steps: lesson.steps.map((step, index) => ({
        id: step.id,
        title: step.title,
        coach: buildEventCoach(lesson, step, index),
      })),
    }
  })
  const launch = LAUNCH_V3_LESSON_IDS.map((id) => {
    const lesson = getLaunchV3Lesson(id)!
    return {
      id,
      title: lesson.title,
      unit: unitOf(id),
      engineLabel: '启蒙' as const,
      adapter: 'LaunchRunAdapter' as const,
      concept: LAUNCH_KNOWLEDGE[id],
      domain: buildLaunchCoach(id, 0)!.domain ?? 'story',
      steps: lesson.steps.map((step, index) => ({
        id: step.id,
        title: step.title,
        coach: buildLaunchCoach(id, index)!,
      })),
    }
  })
  return [...grid, ...event, ...launch]
}

function escapeCell(text: string): string {
  return text.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim()
}

function leakCell(kind: StepCoachKind, thirdHint: string): string {
  if (kind === 'debug') return '否：默认只要求观察；原因与修法在第 2/3 层，点击才显示'
  if (kind === 'solo') {
    return thirdHint.startsWith('先自己')
      ? '否：第三层为同知识点自试提示，点击才显示'
      : '否：第三层给本关局部操作，点击才显示'
  }
  if (kind === 'create') return '否：开放目标，无标准答案可泄露'
  return '否：只给本关提示；第三层点击后给具体操作'
}

export function buildMatrix(): string {
  const courses = buildCourses()
  const byId = new Map(courses.map((course) => [course.id, course]))
  const byUnit = new Map<string, string[]>()
  for (const course of courses) {
    const ids = byUnit.get(course.unit) ?? []
    ids.push(course.id)
    byUnit.set(course.unit, ids)
  }
  for (const [unit, ids] of byUnit) byUnit.set(unit, sortUnitIds(ids))

  const lesson01 = launchLessons.find((lesson) => lesson.id === 'lesson-01-forest-hello')!

  const previousOf = (course: CourseRow): { id: string; title: string; concept: string } | null => {
    if (course.id === 'lesson-02-forest-greeting') {
      return { id: lesson01.id, title: lesson01.title, concept: '开始积木 + 向右移动 100 步的出场顺序' }
    }
    const ids = byUnit.get(course.unit) ?? []
    const index = ids.indexOf(course.id)
    if (index <= 0) return null
    const previous = byId.get(ids[index - 1])
    if (!previous) return null
    return { id: previous.id, title: previous.title, concept: previous.concept }
  }

  const nextOf = (course: CourseRow): { id: string; title: string; concept: string } | null => {
    const ids = byUnit.get(course.unit) ?? []
    const index = ids.indexOf(course.id)
    const next = byId.get(ids[index + 1])
    if (!next) return null
    return { id: next.id, title: next.title, concept: next.concept }
  }

  const reuseOf = (course: CourseRow, previous: ReturnType<typeof previousOf>): string => {
    if (!previous) return '从零建立本单元起点'
    if (course.unit === 'launch') return LAUNCH_REUSE[course.id]
    return previous.concept
  }

  const abilityOf = (course: CourseRow): string => {
    const kinds = new Set(course.steps.map((step) => step.coach.kind))
    const abilities: string[] = []
    if (kinds.has('debug')) abilities.push('观察与调试')
    if (kinds.has('apply')) abilities.push('迁移应用')
    if (kinds.has('solo')) abilities.push('独立规划与自检')
    if (kinds.has('create')) abilities.push('开放创作')
    if (kinds.has('review')) abilities.push('比较与反思')
    abilities.push('先预测再验证')
    return abilities.join('、')
  }

  const totalSteps = courses.reduce((sum, course) => sum + course.steps.length, 0)
  const count = (label: CourseRow['engineLabel']) => courses.filter((course) => course.engineLabel === label).length
  const stepCount = (label: CourseRow['engineLabel']) =>
    courses.filter((course) => course.engineLabel === label).reduce((sum, course) => sum + course.steps.length, 0)

  const lines: string[] = []
  lines.push('# OPS-058 Blockly V3 全课程逐步教学矩阵（自动生成）')
  lines.push('')
  lines.push('> 生成来源：`grid-v3-coach` / `event-v3-coach` / `launch-v3-coach` 的真实课程数据与当前关教练模型。')
  lines.push('> 生成方式：`scripts/ops-058-matrix-gen.test.ts`。运行 `OPS058_WRITE_MATRIX=1 npx vitest run scripts/ops-058-matrix-gen.test.ts` 重新生成；测试套件逐字比对，手改表格会导致 CI 失败。')
  lines.push('')
  lines.push('## 1. 规模')
  lines.push('')
  lines.push(`- 课程：${courses.length}（网格 ${count('网格')} / 事件 ${count('事件')} / 启蒙 ${count('启蒙')}）`)
  lines.push(`- 关卡：${totalSteps}（网格 ${stepCount('网格')} / 事件 ${stepCount('事件')} / 启蒙 ${stepCount('启蒙')}）`)
  lines.push('')
  lines.push('## 2. 逐关矩阵')
  lines.push('')
  lines.push(
    '| # | 课程 ID | 课程 | 关 ID | 关标题 | 教学类型 | 知识点 | 计算思维目标 | 默认任务文案（节选） | 提示 1 | 提示 2 | 提示 3 | 答案泄露 | 与真实判定一致 | 变更/验证 |',
  )
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')

  let rowNumber = 0
  for (const course of courses) {
    for (const step of course.steps) {
      rowNumber += 1
      const { coach } = step
      const hints = coach.hints.length === 3 ? coach.hints : [...coach.hints, '', '', ''].slice(0, 3)
      lines.push(
        `| ${rowNumber} | ${course.id} | ${escapeCell(course.title)} | ${step.id} | ${escapeCell(step.title)} | ${STEP_COACH_LABEL[coach.kind]} | ${escapeCell(course.concept)} | ${GOAL_BY_KIND[coach.kind]} | ${escapeCell(coach.task ?? '')} | ${escapeCell(hints[0])} | ${escapeCell(hints[1])} | ${escapeCell(hints[2])} | ${leakCell(coach.kind, hints[2])} | 是：未改判定，仍由 ${course.adapter} 真实运行检查 | 当前关教练卡；${totalSteps} 关全量断言 |`,
      )
    }
  }

  lines.push('')
  lines.push(`## 3. 知识衔接（${courses.length} 课）`)
  lines.push('')
  lines.push('| # | 课程 ID | 课程 | 引擎 | 已学（上一课） | 复用 | 新学 | 培养能力 | 下一步 |')
  lines.push('|---|---|---|---|---|---|---|---|---|')
  courses.forEach((course, index) => {
    const previous = previousOf(course)
    const next = nextOf(course)
    // "已学" is what the previous course actually taught, not what this course
    // reuses from it. Launch concepts already contain parentheses, so use a
    // colon instead of nesting them one level deeper.
    const learned = previous
      ? course.unit === 'launch'
        ? `${previous.title}：${previous.concept}`
        : `${previous.title}（${previous.concept}）`
      : '无前置课节（本单元起点）'
    const reuse = reuseOf(course, previous)
    const nextText = next
      ? course.unit === 'launch'
        ? `${next.title}：${next.concept}`
        : `${next.title}（${next.concept}）`
      : '暂无下一课'
    lines.push(
      `| ${index + 1} | ${course.id} | ${escapeCell(course.title)} | ${course.adapter} | ${escapeCell(learned)} | ${escapeCell(reuse)} | ${escapeCell(course.concept)} | ${abilityOf(course)} | ${escapeCell(nextText)} |`,
    )
  })
  lines.push('')
  lines.push('说明：复用知识取自上一课 `concept` 与当前课步骤中真实使用的积木/目标；启蒙课按步骤目标归纳为上面列出的具体技能，不再把上一课整段故事目标当作复用知识。`lesson-02` 的前置 `lesson-01` 不在 V3 范围，但它是仓库中已存在的真实课节，因此如实列出；单元起点没有同单元前置课时写“无前置课节”，跨单元依赖未在配置中声明时不用其他单元目标冒充。')
  lines.push('')
  lines.push('## 4. 计算思维目标（教研矩阵用，不逐条展示给儿童）')
  lines.push('')
  lines.push('| 教学类型 | 计算思维目标 | 对儿童的默认呈现 |')
  lines.push('|---|---|---|')
  for (const kind of ['learn', 'review', 'apply', 'solo', 'debug', 'create'] as const) {
    lines.push(`| ${STEP_COACH_LABEL[kind]} | ${GOAL_BY_KIND[kind]} | 类型标签 + 一个当前关问题 + 三层提示 |`)
  }
  lines.push('')
  lines.push('## 5. 答案泄露与判定一致性口径')
  lines.push('')
  lines.push('- 只显示当前关：契约 `goal5` 第 5 条固定为当前关提示；任务面板 `taskPanelMode=slot`，不再渲染整课关标题、方法清单或全部提示。')
  lines.push('- 错误实验：默认任务只写“按原样运行并观察什么”，不写错误原因或修复方法；默认预测问题也只问会看到什么，不点明缺失或接反的积木；原因放在第 2 层，具体修法放在第 3 层，均需点击。')
  lines.push('- 提示按真实知识点分类（移动、消息、事件、循环、节奏、先后顺序、双人、故事）：消息课不会出现“停在哪里、差几步”，节奏课不会出现移动距离话术。')
  lines.push('- 第 1 层方向/问题，第 2 层知识/积木线索，第 3 层具体操作；一次点击只看一层，不自动弹出。练习关第 3 层为同知识点自试提示或本关局部操作；创意关第 3 层为真实目标内的开放方案提示。')
  lines.push('- 判定未改：网格 / 事件 / 启蒙仍分别由 `GridRunAdapter` / `EventRunAdapter` / `LaunchRunAdapter` 运行真实引擎。')
  lines.push('- “答案泄露”列按“是否自动呈现”判定：错误实验默认不呈现原因或修法；第三层必须点击三次才显示，允许给当前关的具体操作或修法；任何层级都不出现后续关答案。')
  lines.push('')
  lines.push('## 6. 后续课程统一规范')
  lines.push('')
  lines.push('1. 新增或修改关卡时，任务面板只放当前关：关名、1～2 句任务、一个思考问题、三层提示与运行反馈；禁止在面板或帮助抽屉罗列整课方法清单、后续关标题或后续关答案。')
  lines.push('2. 每个关卡必须映射到六种教学类型之一：学一学、想一想、试一试、自己做、找一找、创一创；类型由真实 `kind` / 关型 / 作品步骤决定，不按文案猜测。')
  lines.push('3. 三层提示固定为“方向或问题 → 知识或积木线索 → 具体操作”；只在点击后逐层显示，一次一层，不自动弹出，不直接给完整程序。')
  lines.push('4. 自己做第 3 层用同知识点自试提示或本关局部操作，创一创第 3 层用真实目标内的开放方案提示；错误实验默认只运行观察，原因与修法只在第 2/3 层。判定仍由真实执行器完成，不得为教学文案改判定或伪造通过。')
  lines.push('5. 知识衔接按单元顺序的上一课 `concept` 与当前课的步骤目标提取；启蒙课使用步骤中真实出现的积木和动作，不把上一课完整目标当作复用知识。没有前置证据时写“无前置课节”或“未明确”，不得编造；范围外真实前置课（如 `lesson-01`）必须保留。')
  lines.push('6. 新增课程须同时补 `v3-step-coach` 全量断言（覆盖全部课程与关卡、无后续关标题、六类可达、错误实验默认不泄露答案）与三断点真实 Chrome 证据；矩阵由真实数据生成，改数据后重新生成，不手改表格。')
  lines.push('')

  return lines.join('\n')
}

describe('OPS-058 generated step matrix', () => {
  it('matches the checked-in matrix, or rewrites it when explicitly asked', () => {
    const generated = buildMatrix()
    if (process.env.OPS058_WRITE_MATRIX === '1') writeFileSync(MATRIX_PATH, generated, 'utf8')
    const checkedIn = readFileSync(MATRIX_PATH, 'utf8').replace(/\r\n/g, '\n')
    expect(checkedIn).toBe(generated)
  })

  it('covers 35 courses and 167 steps from real data', () => {
    const matrix = buildMatrix()
    expect(matrix).toContain('- 课程：35（网格 16 / 事件 8 / 启蒙 11）')
    expect(matrix).toContain('- 关卡：167（网格 80 / 事件 40 / 启蒙 47）')
    expect(matrix.match(/^\| \d+ \| /gm)?.length).toBeGreaterThanOrEqual(167)
  })

  it('keeps concrete continuity instead of copying the previous whole goal', () => {
    const matrix = buildMatrix()
    expect(matrix).toContain('小狐狸出场：开始积木 + 向右移动 100 步的出场顺序')
    expect(matrix).toContain('小狐狸打招呼：出场后说欢迎的话（开始 → 移动 → 对白）')
    expect(matrix).toContain('开始积木 + 向右移动 100 步的出场顺序')
    expect(matrix).not.toContain('复用上一课的“')
  })
})
