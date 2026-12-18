import type { CharacterId } from '@/features/lessons/playable-stage/character-art'
import { g0u1GridLessons } from '@/content/curriculum/g0-u1-grid-lessons'
import { g0u2EventLessons } from '@/content/curriculum/g0-u2-event-lessons'
import { g0u3EventLessons } from '@/content/curriculum/g0-u3-event-loop-lessons'
import { g0u3LoopLessons } from '@/content/curriculum/g0-u3-loop-lessons'
import { getG2ScratchLesson } from '@/content/curriculum/g2-u1-scratch-lessons'
import { getStoryLesson } from '@/content/curriculum/g1-u1-story-lessons'
import g3 from '@/content/curriculum/track-g3-detailed-lessons-v2.json'
import { getCatalogLesson, curriculumTracks } from '@/features/curriculum/full-catalog-access'
import { getLessonMaturity } from '@/features/curriculum/lesson-maturity'
import { EVENT_V3_ROUTE_PREFIX } from '@/features/lessons/event-v3/event-v3-lessons'
import type { PracticeEngine, PracticeKind } from '@/features/practice/practice-model'
import { a0u1L01 } from '@/content/curriculum/a0-u1-ai-lessons'
import { buildL03StudioLesson, L03_LEVEL_TITLES } from '@/features/lessons/g2-u3-l03/studio/l03-studio-lesson'
import { buildL04StudioLesson, L04_LEVEL_TITLES } from '@/features/lessons/g2-u3-l04/studio/l04-studio-lesson'
import { buildL05StudioLesson, L05_LEVEL_TITLES } from '@/features/lessons/g2-u3-l05/studio/l05-studio-lesson'
import { buildL06StudioLesson, L06_LEVEL_TITLES } from '@/features/lessons/g2-u3-l06/studio/l06-studio-lesson'
import { getStoryLesson as getRegistryStoryLesson } from '@/features/lessons/story/story-registry'
import { pythonPracticeLessons } from '@/features/python-lab/python-multi-grade'
import { getPracticeLevel,
  getUnitPracticeProject,
  practiceRoute,
  unitPracticeRoute,
} from '@/features/practice/practice-registry'

/**
 * OPS-083: one course-detail view model for every catalog lesson.
 *
 * The catalog JSON only stores outline-level fields (and its `learningOutcome`
 * is generic boilerplate), so the detail page reads the real lesson content
 * that the classroom already uses: story, concept, objectives, task steps and
 * project name. Lessons without a detailed content source fall back to the
 * truthful outline fields instead of inventing teaching copy.
 *
 * 2026-12-07 refinement: the preview scene is now composed from the real
 * classroom art per stage (G0 grid lesson, G1 theatre story, G2 Scratch stage,
 * G3 self-made-block workshop) instead of one standalone sprite. The backdrop
 * and characters are real classroom art; the speech bubble and command chips
 * are generic per-variant illustrations, explicitly labelled 示意 on the page
 * — they are NOT this lesson's real dialogue or block sequence. Practice and
 * unit-project cards carry a thumbnail derived from the practice engine's real
 * data (grid level / story / Scratch), never unrelated decoration.
 */

export type CourseStepKind =
  | 'error-lab'
  | 'guided'
  | 'design'
  | 'build'
  | 'run'
  | 'practice-a'
  | 'practice-b'
  | 'creative'
  | 'story'
  | 'review'
  | 'other'

export type CourseDetailStep = {
  id: string
  title: string
  kind: CourseStepKind
  kindLabel: string
  isProject: boolean
}

export type CourseSceneCharacterSlot = 'left' | 'right' | 'center'

export type CourseSceneChip = {
  label: string
  /** Real classroom block colour (start yellow, motion blue, event amber, looks purple...). */
  color: string
}

export type CourseDetailScene = {
  variant: 'grid' | 'theatre' | 'scratch' | 'flags' | 'image'
  label: string
  alt: string
  /** Licensed in-repo backdrop art (forest/garden/stage...). */
  backdrop?: string
  characters: { id: CharacterId; slot: CourseSceneCharacterSlot }[]
  /** Illustrative theatre bubble (generic per variant, labelled 示意). */
  bubble?: string
  /** Visible note marking the bubble/chips as illustrative, not lesson copy. */
  illustrativeNote?: string
  chips: CourseSceneChip[]
  /** Six self-made-block star flags for the G3 workshop preview. */
  flagCount?: number
  /** Single-image fallback for lessons without a composed preview. */
  src?: string
}

export type CourseGridThumb = {
  kind: 'grid'
  cols: number
  rows: number
  start: { x: number; y: number }
  goal: { x: number; y: number }
  water?: { x: number; y: number }[]
  key?: { x: number; y: number }
  door?: { x: number; y: number }
  rocks?: { x: number; y: number }[]
}

export type CourseEngineThumb = { kind: 'story' | 'scratch' | 'event' | 'workspace' }

export type CourseThumb = CourseGridThumb | CourseEngineThumb

export type CourseDetailPractice = {
  kind: PracticeKind
  kindLabel: string
  title: string
  href: string
  tone: string
  thumb: CourseThumb
}

export type CourseDetailView = {
  id: string
  title: string
  trackId: string
  trackTitle: string
  unitId: string
  unitTitle: string
  unitNumber: number
  lessonNumber: number
  phase: string
  concepts: string[]
  focusConcept: string
  /** Child-facing story/opening. Null when this lesson has no detailed content yet. */
  story: string | null
  /** The single concept this lesson teaches, in classroom wording. */
  concept: string | null
  objectives: string[]
  steps: CourseDetailStep[]
  projectTitle: string | null
  scene: CourseDetailScene | null
  status: {
    label: string
    note: string
    tone: 'green' | 'amber' | 'gray'
  }
  /** Real ledger maturity, used for the status marker the catalog already exposes. */
  maturityLevel: number
  maturityLabel: string
  trialRoute: string | null
  /**
   * The catalog's per-engine entry test id (scratch / event / story / grid /
   * python-…-trial-entry), kept from the previous detail page so the classroom
   * e2e suites keep one stable entry contract across the template change.
   */
  entryTestId: string
  /**
   * The lesson's own first-visit CTA wording from the previous page (e.g. G0-U3-L05
   * 「开始画围栏」), or null for the template default 「开始学习」.
   */
  startLabel: string | null
  /**
   * True where the previous page used a document navigation (WorkspaceLink) into
   * the classroom: Scratch golden workbenches, whose native beforeunload guards
   * unsaved edits on Back. Every other entry keeps client-side navigation.
   */
  documentNavigation: boolean
  practice: CourseDetailPractice[]
  unitProject: { title: string; theme: string; href: string; thumb: CourseThumb } | null
}

type DetailedLesson = {
  story?: string
  concept?: string
  objectives?: string[]
  steps?: { id: string; title: string; kind?: string; level?: { scenery?: string } }[]
  project?: { stepId?: string; title?: string }
}

type G3Lesson = (typeof g3.lessons)[number]

const STEP_KIND_LABELS: Record<string, string> = {
  'error-lab': '先找错',
  guided: '跟着做',
  design: '先设计',
  build: '动手做',
  run: '运行看看',
  'practice-a': '自己试',
  'practice-b': '再试一次',
  creative: '自由创作',
  story: '故事任务',
  review: '复盘',
}

const PRACTICE_KIND_LABELS: Record<PracticeKind, string> = {
  basic: '基础练习',
  advanced: '进阶练习',
  creative: '创作练习',
}

const PRACTICE_KIND_TONES: Record<PracticeKind, string> = {
  basic: '',
  advanced: 'kc-v2c-chip-amber',
  creative: 'kc-v2c-chip-green',
}

/** Classroom scenery id → the licensed original scene SVG the classroom draws. */
const SCENES: Record<string, { src: string; alt: string; label: string }> = {
  treehouse: { src: '/kc-scenes/treehouse.svg', alt: '小狐狸的树屋与两块指令牌', label: '小狐狸的树屋' },
  signpost: { src: '/kc-scenes/post-signpost.svg', alt: '森林邮局与指向上下左右的四向路牌', label: '森林邮局的四向路牌' },
  counting: { src: '/kc-scenes/counting-board.svg', alt: '松鼠的数数牌和三颗橡果', label: '松鼠的数数牌' },
  turnsign: { src: '/kc-scenes/turn-sign.svg', alt: '路口转弯牌与小石头', label: '路口的转弯牌' },
  keyhook: { src: '/kc-scenes/key-hook.svg', alt: '钥匙挂钩牌：钥匙、箭头和小锁', label: '钥匙挂钩牌' },
  guidemap: { src: '/kc-scenes/guide-map.svg', alt: '森林向导的手绘地图', label: '森林向导的地图' },
  mushroompath: { src: '/kc-scenes/mushroom-path.svg', alt: '小熊的蘑菇路牌和红蓝红蓝四个脚印', label: '小熊的蘑菇小路' },
  puddlesign: { src: '/kc-scenes/puddle-sign.svg', alt: '小兔子的水坑路牌', label: '小兔子的水坑路牌' },
  wateringplan: { src: '/kc-scenes/watering-plan.svg', alt: '浇水机器人的巡回计划', label: '浇水机器人的计划' },
  'morning-glade': { src: '/kc-scenes/morning-glade.svg', alt: '清晨的林间空地：太阳、草坡和小树', label: '清晨的林间空地' },
  'stage-flags': { src: '/kc-scenes/stage-flags.svg', alt: '森林开幕舞台：木头舞台、彩旗串和旗杆', label: '森林开幕舞台' },
  'bell-tree': { src: '/kc-scenes/bell-tree.svg', alt: '老橡树和树枝上的森林铃铛', label: '铃铛树下' },
  'two-doors': { src: '/kc-scenes/two-doors.svg', alt: '红色幕帘、两扇后台门和木头舞台', label: '森林小剧场' },
  'apple-tree': { src: '/kc-scenes/apple-tree.svg', alt: '天空、草坡、苹果树和红苹果', label: '苹果园' },
  'meeting-stage': { src: '/kc-scenes/meeting-stage.svg', alt: '彩旗、聚光灯、圆形木舞台和观众树桩', label: '森林见面会舞台' },
  'firefly-night': { src: '/kc-scenes/firefly-night.svg', alt: '池塘边的萤火虫夜晚', label: '池塘边的萤火虫夜' },
}

/** The four core stages whose 96 lessons share the unified V2 detail template. */
export const UNIFIED_DETAIL_TRACK_IDS = ['G0', 'G1', 'G2', 'G3'] as const

export const UNIFIED_DETAIL_LESSON_IDS: ReadonlySet<string> = new Set(
  curriculumTracks
    .filter((track) => (UNIFIED_DETAIL_TRACK_IDS as readonly string[]).includes(track.id))
    .flatMap((track) => track.units.flatMap((unit) => unit.lessons.map((lesson) => lesson.id))),
)

function detailedLesson(id: string): DetailedLesson | null {
  return (
    (g0u1GridLessons[id] as DetailedLesson | undefined) ??
    (g0u3LoopLessons[id] as DetailedLesson | undefined) ??
    (g0u2EventLessons[id] as DetailedLesson | undefined) ??
    (g0u3EventLessons[id] as DetailedLesson | undefined) ??
    null
  )
}

function g3Lesson(id: string): G3Lesson | null {
  return g3.lessons.find((lesson) => lesson.id === id) ?? null
}

function firstScenery(detail: DetailedLesson | null): string | null {
  return detail?.steps?.find((step) => step.level?.scenery)?.level?.scenery ?? null
}

/** Backdrops/characters are real classroom art; bubble/chips are illustrative. */
function sceneFor(lessonId: string, detail: DetailedLesson | null, focusConcept: string): CourseDetailScene | null {
  const storyLesson = getStoryLesson(lessonId) ?? getRegistryStoryLesson(lessonId)
  if (storyLesson) {
    return {
      variant: 'theatre',
      label: '森林小剧场',
      alt: '森林小剧场里，小狐狸准备好了开场白，小兔子在台下等着看',
      backdrop: '/kc-scenes/two-doors.svg',
      characters: [
        { id: 'fox', slot: 'left' },
        { id: 'rabbit', slot: 'right' },
      ],
      // Generic theatre illustration (only G1-U1-L01's real opening line is
      // this sentence); labelled 示意 so it never poses as lesson copy.
      bubble: '欢迎来到森林剧场',
      illustrativeNote: '气泡与积木为示意，不是本课的真实台词与积木顺序',
      chips: [
        { label: '当故事开始', color: '#f0a73a' },
        { label: '说 开场白', color: '#4c97ff' },
        { label: '向右移动', color: '#9966ff' },
      ],
    }
  }

  if (getG2ScratchLesson(lessonId)) {
    return {
      variant: 'scratch',
      label: 'Scratch 舞台与小精灵',
      alt: 'Scratch 舞台上的春日公园里，小鸟精灵和绿旗积木',
      backdrop: '/kc-scenes/garden.svg',
      characters: [{ id: 'bird', slot: 'center' }],
      illustrativeNote: '积木为示意，不是本课的真实积木顺序',
      chips: [
        { label: '当绿旗被点击', color: '#ffab19' },
        { label: '移到 x:80 y:60', color: '#4c97ff' },
        { label: '当角色被点击', color: '#ffab19' },
      ],
    }
  }

  if (lessonId.startsWith('G3-') && focusConcept === '自制积木') {
    return {
      variant: 'flags',
      label: '六面星旗工作台',
      alt: '浇水机器人给六面大小不同的旗子画上五角星花纹',
      backdrop: '/kc-scenes/morning-glade.svg',
      characters: [{ id: 'robot', slot: 'left' }],
      flagCount: 6,
      illustrativeNote: '积木为示意，不是本课的真实积木顺序',
      chips: [
        { label: '定义 画星形(大小)', color: '#ff6680' },
        { label: '重复执行 6 次', color: '#ffab19' },
        { label: '移动 (大小) 步', color: '#4c97ff' },
      ],
    }
  }

  const scenery = firstScenery(detail)
  if (lessonId.startsWith('G0-U1-') && scenery === 'treehouse') {
    return {
      variant: 'grid',
      label: '小狐狸的树屋',
      alt: '森林里的小狐狸站在树屋和蘑菇屋之间，旁边是开始与移动指令',
      backdrop: '/kc-scenes/forest.svg',
      characters: [
        { id: 'fox', slot: 'left' },
        { id: 'bear', slot: 'right' },
      ],
      illustrativeNote: '指令牌为示意，不是本课的真实指令顺序',
      chips: [
        { label: '开始', color: '#ffbf00' },
        { label: '向前 1 格', color: '#4c97ff' },
        { label: '到达蘑菇屋', color: '#148767' },
      ],
    }
  }

  const scene = scenery ? SCENES[scenery] : null
  return scene ? { ...scene, variant: 'image', characters: [], chips: [] } : null
}

function engineThumb(engine: PracticeEngine): CourseEngineThumb {
  if (engine === 'story') return { kind: 'story' }
  if (engine === 'scratch') return { kind: 'scratch' }
  if (engine === 'event') return { kind: 'event' }
  if (engine === 'grid') return { kind: 'event' }
  return { kind: 'workspace' }
}

function gridThumb(source: { engine: PracticeEngine; level?: unknown }): CourseThumb {
  const level = source.level as
    | {
        cols: number
        rows: number
        start: { x: number; y: number }
        goal: { x: number; y: number }
        water?: { x: number; y: number }[]
        key?: { x: number; y: number }
        door?: { x: number; y: number }
        rocks?: { x: number; y: number }[]
      }
    | undefined
  if (source.engine === 'grid' && level) {
    return {
      kind: 'grid',
      cols: level.cols,
      rows: level.rows,
      start: level.start,
      goal: level.goal,
      water: level.water,
      key: level.key,
      door: level.door,
      rocks: level.rocks,
    }
  }
  return engineThumb(source.engine)
}

/** OPS-102: G2 Studio detail route titles, from each lesson's real contract. */
const STUDIO_DETAIL_LESSONS: Record<string, { titles: string[]; story: string | null; objectives: string[] }> = {
  'G2-U3-L03': { titles: Object.values(L03_LEVEL_TITLES), story: buildL03StudioLesson('explore').brief, objectives: [...buildL03StudioLesson('explore').goal5] },
  'G2-U3-L04': { titles: Object.values(L04_LEVEL_TITLES), story: buildL04StudioLesson('explore').brief, objectives: [...buildL04StudioLesson('explore').goal5] },
  'G2-U3-L05': { titles: Object.values(L05_LEVEL_TITLES), story: buildL05StudioLesson('explore').brief, objectives: [...buildL05StudioLesson('explore').goal5] },
  'G2-U3-L06': { titles: Object.values(L06_LEVEL_TITLES), story: buildL06StudioLesson('explore').brief, objectives: [...buildL06StudioLesson('explore').goal5] },
}

function stepsFor(
  lessonId: string,
  detail: DetailedLesson | null,
  storyLesson: ReturnType<typeof getStoryLesson>,
  g2Lesson: ReturnType<typeof getG2ScratchLesson>,
  g3Item: G3Lesson | null,
): CourseDetailStep[] {
  if (storyLesson) {
    return storyLesson.steps.map((step) => ({
      id: step.id,
      title: step.title,
      kind: step.kind as CourseStepKind,
      kindLabel: STEP_KIND_LABELS[step.kind] ?? '课堂环节',
      isProject: false,
    }))
  }

  // OPS-102: G1 L03+ classroom data lives in the story registry, not the
  // content-side registry (which only holds L01/L02). Read the real
  // classroom steps so the detail route matches the classroom.
  const registryLesson = getRegistryStoryLesson(lessonId)
  if (registryLesson) {
    const kinds: Record<string, CourseStepKind> = {
      error: 'error-lab',
      guided: 'guided',
      practice: 'practice-a',
      creative: 'creative',
      review: 'review',
    }
    return registryLesson.steps.map((step) => {
      const kind = kinds[step.kind] ?? 'other'
      return { id: step.id, title: step.title, kind, kindLabel: STEP_KIND_LABELS[kind] ?? '课堂环节', isProject: step.kind === 'creative' }
    })
  }

  if (g2Lesson) {
    const kinds: Record<string, CourseStepKind> = {
      practiceA: 'practice-a',
      practiceB: 'practice-b',
      debug: 'error-lab',
      create: 'creative',
    }
    return g2Lesson.tasks.map((task) => {
      const kind = kinds[task.id] ?? 'other'
      return { id: task.id, title: task.title, kind, kindLabel: STEP_KIND_LABELS[kind] ?? '课堂环节', isProject: false }
    })
  }

  // OPS-102: G2 Studio lessons (L03–L06) — route from the real Studio
  // contract methodSteps / level titles, not the 5-step lesson-plan JSON.
  const studio = STUDIO_DETAIL_LESSONS[lessonId]
  if (studio) {
    return studio.titles.map((title, index) => ({
      id: `${lessonId}-level-${index + 1}`,
      title,
      kind: 'other' as CourseStepKind,
      kindLabel: '课堂关卡',
      isProject: index === studio.titles.length - 1,
    }))
  }

  // OPS-102: Python labs are single-task classrooms; the route mirrors the
  // real classroom sections (task → real test feedback → practice B),
  // sourced from the classroom data, not the lesson-plan JSON.
  if (lessonId === 'P0-U1-L01') {
    return [
      { id: 'task', title: '让 Python 程序只打印一行', kind: 'guided', kindLabel: STEP_KIND_LABELS.guided, isProject: false },
      { id: 'run', title: '查看运行结果', kind: 'run', kindLabel: STEP_KIND_LABELS.run, isProject: false },
      { id: 'practice-b', title: '练习 B：改成自己的问候语', kind: 'practice-b', kindLabel: STEP_KIND_LABELS['practice-b'], isProject: true },
    ]
  }
  const pythonLesson = pythonPracticeLessons[lessonId as keyof typeof pythonPracticeLessons]
  if (pythonLesson && lessonId.startsWith('P0-')) {
    return [
      { id: 'task', title: pythonLesson.title.replace(/^第\d+课 · /, ''), kind: 'guided', kindLabel: STEP_KIND_LABELS.guided, isProject: false },
      { id: 'run', title: `真实 Python 测试反馈（${pythonLesson.cases.length} 组）`, kind: 'run', kindLabel: STEP_KIND_LABELS.run, isProject: false },
      { id: 'practice-b', title: '练习 B：自选输入实验', kind: 'practice-b', kindLabel: STEP_KIND_LABELS['practice-b'], isProject: true },
    ]
  }

  // OPS-102: A0 classify classroom sections from its real task data.
  if (lessonId === a0u1L01.id) {
    const kinds: Record<string, CourseStepKind> = { practiceA: 'practice-a', practiceB: 'practice-b', create: 'creative' }
    return a0u1L01.tasks
      .filter((task) => task.id in kinds)
      .map((task) => {
        const kind = kinds[task.id]
        return { id: task.id, title: task.title, kind, kindLabel: STEP_KIND_LABELS[kind] ?? '课堂环节', isProject: task.id === 'create' }
      })
  }

  if (g3Item) {
    return g3Item.teachingSteps.map((step) => ({
      id: `${g3Item.id}-step-${step.step}`,
      title: step.learnerAction,
      kind: 'other' as CourseStepKind,
      kindLabel: step.phase,
      isProject: false,
    }))
  }

  const projectStepId = detail?.project?.stepId
  return (detail?.steps ?? []).map((step) => {
    const kind = (step.kind ?? 'other') as CourseStepKind
    return {
      id: step.id,
      title: step.title,
      kind,
      kindLabel: STEP_KIND_LABELS[kind] ?? '课堂环节',
      isProject: !!projectStepId && step.id === projectStepId,
    }
  })
}

function courseStatus(id: string): CourseDetailView['status'] & { trialRoute: string | null } {
  const maturity = getLessonMaturity(id)
  if (!maturity || !maturity.trialAvailable || !maturity.trialRoute) {
    return {
      label: '内容预览',
      note: '课堂还在准备中，暂不开放直接闯关。',
      tone: 'gray',
      trialRoute: null,
    }
  }
  if (maturity.published) {
    return {
      label: '已正式发布',
      note: '完成课堂和练习后，会记录为正式课程成绩。',
      tone: 'green',
      trialRoute: maturity.trialRoute,
    }
  }
  return {
    label: '现在可以试玩',
    note: '实验入口，可以试玩；课堂会真的运行，成绩暂不记录。',
    tone: 'green',
    trialRoute: maturity.trialRoute,
  }
}

type LessonEngine = NonNullable<ReturnType<typeof getLessonMaturity>>['engine']

/** Same branches as the legacy catalog page (legacy-catalog-lesson.tsx). */
export function entryTestIdFor(lessonId: string, engine: LessonEngine | undefined, trial: string | null): string {
  if (!trial) return 'course-detail-start'
  if (engine === 'scratch-vm') return 'scratch-trial-entry'
  if (engine === 'pyodide') return lessonId === 'P0-U1-L01' ? 'python-trial-entry' : 'python-multi-trial-entry'
  if (engine === 'blockly') {
    if (trial.startsWith('/learn/event-lab/') || trial.startsWith(EVENT_V3_ROUTE_PREFIX)) return 'event-trial-entry'
    if (trial.startsWith('/learn/story-lab/')) return 'story-trial-entry'
    return 'grid-trial-entry'
  }
  return 'course-detail-start'
}

export function getCourseDetailView(lessonId: string): CourseDetailView | null {
  const found = getCatalogLesson(lessonId)
  if (!found) return null
  const { lesson, unit, track } = found
  const detail = detailedLesson(lesson.id)
  const storyLesson = getStoryLesson(lesson.id)
  const g2Lesson = getG2ScratchLesson(lesson.id)
  const g3Item = g3Lesson(lesson.id)
  const practiceLevel = getPracticeLevel(lesson.id)
  const unitProject = getUnitPracticeProject(unit.id)
  const maturity = getLessonMaturity(lesson.id)
  const status = courseStatus(lesson.id)

  const unitNumber = track.units.findIndex((item) => item.id === unit.id) + 1
  const lessonNumber = unit.lessons.findIndex((item) => item.id === lesson.id) + 1

  const registryLesson = getRegistryStoryLesson(lesson.id)
  const studioDetail = STUDIO_DETAIL_LESSONS[lesson.id]
  const pythonDetail = lesson.id.startsWith('P0-')
    ? pythonPracticeLessons[lesson.id as keyof typeof pythonPracticeLessons]
    : undefined
  const objectives = storyLesson?.objectives
    ? storyLesson.objectives
    : registryLesson
      ? [registryLesson.objective]
      : studioDetail
        ? studioDetail.objectives
        : lesson.id === a0u1L01.id
          ? [a0u1L01.rule]
          : pythonDetail
            ? [pythonDetail.prompt]
            : g2Lesson
              ? g2Lesson.tasks.map((task) => task.skill)
              : g3Item
                ? [g3Item.learningOutcome, g3Item.project.learnerBuild]
                : (detail?.objectives ?? [])

  const projectTitle = g3Item?.project.title ?? detail?.project?.title ?? null

  return {
    id: lesson.id,
    title: lesson.title,
    trackId: track.id,
    trackTitle: track.title,
    unitId: unit.id,
    unitTitle: unit.title,
    unitNumber: unitNumber || 1,
    lessonNumber: lessonNumber || 1,
    phase: lesson.phase,
    concepts: lesson.concepts ?? [],
    focusConcept: lesson.focusConcept,
    story: storyLesson?.story ?? registryLesson?.story ?? studioDetail?.story ?? (lesson.id === a0u1L01.id ? a0u1L01.story : null) ?? g2Lesson?.story ?? g3Item?.story ?? detail?.story ?? null,
    concept: storyLesson?.concept ?? (lesson.id === a0u1L01.id ? a0u1L01.concept : null) ?? g2Lesson?.concept ?? g3Item?.focusConcept ?? detail?.concept ?? null,
    objectives,
    steps: stepsFor(lesson.id, detail, storyLesson, g2Lesson, g3Item),
    projectTitle,
    scene: sceneFor(lesson.id, detail, lesson.focusConcept),
    status: { label: status.label, note: status.note, tone: status.tone },
    maturityLevel: maturity?.level ?? 0,
    maturityLabel: maturity?.label ?? '',
    trialRoute: status.trialRoute,
    entryTestId: entryTestIdFor(lesson.id, maturity?.engine, status.trialRoute),
    startLabel: g0u3LoopLessons[lesson.id]?.trialIntroduction?.action ?? null,
    documentNavigation: maturity?.engine === 'scratch-vm' && !!status.trialRoute && status.trialRoute.endsWith('/golden'),
    practice: (practiceLevel?.exercises ?? []).map((exercise) => ({
      kind: exercise.kind,
      kindLabel: PRACTICE_KIND_LABELS[exercise.kind],
      title: exercise.title,
      href: practiceRoute(lesson.id, exercise.kind),
      tone: PRACTICE_KIND_TONES[exercise.kind],
      thumb: gridThumb(exercise),
    })),
    unitProject: unitProject
      ? {
          title: unitProject.title,
          theme: unitProject.theme,
          href: unitPracticeRoute(unit.id),
          thumb: gridThumb(unitProject),
        }
      : null,
  }
}
