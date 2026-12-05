import { describe, expect, it } from 'vitest'

import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { programNeedsClick } from '@/features/lessons/story/story-runtime'

import {
  evaluateG1StoryPractice,
  G1_STORY_PRACTICE,
  G1_STORY_PROJECTS,
  sourceStepFor,
} from './g1-story-practice'
import { starterIsAnswer, type StoryPracticeExercise } from './practice-model'

function clicksFor(exercise: StoryPracticeExercise, program: ProgramBlock[]): string[] {
  if (!programNeedsClick(program)) return []
  const resolved = sourceStepFor(exercise)
  if (!resolved) return []
  const clickable = resolved.lesson.props.find((prop) => prop.kind === 'chest' || prop.kind === 'button')
  if (!clickable) return []
  const required = exercise.requiredClicks ?? resolved.step.requiredClicks ?? 1
  return Array.from({ length: required }, () => clickable.id)
}

const levels = Object.values(G1_STORY_PRACTICE)
const exercises = levels.flatMap((level) => level.exercises)

describe('G1 story practice (G1-U1-L02 … G1-U4-L06)', () => {
  it('registers 23 lessons × 3 exercises with globally unique ids', () => {
    expect(levels).toHaveLength(23)
    expect(exercises).toHaveLength(69)
    const ids = exercises.map((exercise) => exercise.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const level of levels) {
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      for (const exercise of level.exercises) {
        expect(exercise.lessonId).toBe(level.lessonId)
        expect(exercise.unitId).toBe(level.unitId)
        expect(exercise.track).toBe('G1')
        expect(exercise.engine).toBe('story')
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.minutes[0]).toBeGreaterThan(0)
        expect(exercise.minutes[1]).toBeGreaterThan(exercise.minutes[0])
      }
    }
  })

  it('only builds on real registered lessons and steps', () => {
    for (const exercise of exercises) {
      if (exercise.dialogueExpected) continue
      const resolved = sourceStepFor(exercise)
      expect(resolved, `${exercise.id} source lesson/step`).not.toBeNull()
      expect(resolved!.lesson.id).toBe(exercise.sourceLessonId)
    }
  })

  it('uses a practice goal rather than the classroom goal', () => {
    for (const exercise of exercises) {
      if (exercise.dialogueExpected) continue
      const resolved = sourceStepFor(exercise)!
      const classroom = resolved.step.goal.checks.map((check) => check.id).join('|')
      const practice = (exercise.practiceGoal?.checks ?? []).map((check) => check.id).join('|')
      expect(practice, `${exercise.id} should not copy the classroom goal`).not.toBe(classroom)
    }
  })

  it('really passes every accepted solution', () => {
    for (const exercise of exercises) {
      expect(exercise.solutions?.length, `${exercise.id} solutions`).toBeGreaterThan(0)
      for (const [index, solution] of (exercise.solutions ?? []).entries()) {
        const check = evaluateG1StoryPractice(exercise, solution, clicksFor(exercise, solution))
        expect(check.passed, `${exercise.id} solution ${index}: ${check.failure} ${check.message}`).toBe(true)
        expect(check.failure).toBeNull()
      }
    }
  })

  it('never starts from a complete answer and always fails the starter', () => {
    for (const exercise of exercises) {
      expect(starterIsAnswer(exercise), `${exercise.id} starter is an answer`).toBe(false)
      const starter = evaluateG1StoryPractice(exercise, exercise.starterBlocks, clicksFor(exercise, exercise.starterBlocks))
      expect(starter.passed, `${exercise.id} starter passed`).toBe(false)
    }
  })

  it('reproduces every counterexample failure exactly', () => {
    for (const exercise of exercises) {
      expect(exercise.counterExamples.length, `${exercise.id} counterexamples`).toBeGreaterThan(0)
      for (const [index, counter] of exercise.counterExamples.entries()) {
        const check = evaluateG1StoryPractice(exercise, counter.program, clicksFor(exercise, counter.program))
        expect(check.passed, `${exercise.id} counterexample ${index} passed unexpectedly`).toBe(false)
        expect(check.failure, `${exercise.id} counterexample ${index}`).toBe(counter.failure)
      }
    }
  })

  it('keeps the L02 turn-taking judge with practice-only expectations', () => {
    const basic = G1_STORY_PRACTICE['G1-U1-L02'].exercises[0]
    const wrong = evaluateG1StoryPractice(basic, [
      { type: 'when_start' },
      { type: 'say_line', line: 'hello' },
      { type: 'switch_character' },
      { type: 'say_line', line: 'glad' },
    ])
    expect(wrong.failure).toBe('wrong_actor')
    const creative = G1_STORY_PRACTICE['G1-U1-L02'].exercises[2]
    const short = evaluateG1StoryPractice(creative, [
      { type: 'when_start' },
      { type: 'switch_character' },
      { type: 'say_line', line: 'hello' },
      { type: 'switch_character' },
      { type: 'say_line', line: 'glad' },
    ])
    expect(short.failure).toBe('too_few_lines')
  })
})

describe('G1 story unit projects', () => {
  const projects = Object.values(G1_STORY_PROJECTS)

  it('registers one real story project per unit', () => {
    expect(projects.map((project) => project.id)).toEqual([
      'G1-U1/project',
      'G1-U2/project',
      'G1-U3/project',
      'G1-U4/project',
    ])
    for (const project of projects) {
      expect(project.engine).toBe('story')
      expect(project.storyExercise?.id).toBe(project.id)
      expect(project.storyExercise?.kind).toBe('creative')
      expect(project.suggestions).toHaveLength(3)
      expect(project.objectiveAcceptance.length).toBeGreaterThan(0)
    }
  })

  it('passes its real accepted solution and fails its starter', () => {
    for (const project of projects) {
      const exercise = project.storyExercise!
      expect(exercise.solutions?.length).toBeGreaterThan(0)
      for (const solution of exercise.solutions ?? []) {
        const check = evaluateG1StoryPractice(exercise, solution, clicksFor(exercise, solution))
        expect(check.passed, `${project.id} solution: ${check.failure} ${check.message}`).toBe(true)
      }
      const starter = evaluateG1StoryPractice(exercise, exercise.starterBlocks, clicksFor(exercise, exercise.starterBlocks))
      expect(starter.passed, `${project.id} starter passed`).toBe(false)
    }
  })

  it('reproduces project counterexample failures', () => {
    for (const project of projects) {
      const exercise = project.storyExercise!
      expect(exercise.counterExamples.length).toBeGreaterThan(0)
      for (const counter of exercise.counterExamples) {
        const check = evaluateG1StoryPractice(exercise, counter.program, clicksFor(exercise, counter.program))
        expect(check.passed).toBe(false)
        expect(check.failure, `${project.id} counterexample`).toBe(counter.failure)
      }
    }
  })
})

/**
 * OPS-069（P0-3）：解法与判定所用的台词 id 必须在界面下拉里可选。
 * 此前单测只断言“手写解法能过判定”，从不检查解法用的值在界面上可选，
 * G1-U1 单元项目才出现“选项存在但孩子无法识别”的缺口。
 */
describe('story practice line coverage', () => {
  const LINE_BLOCK_TYPES = new Set(['say_line', 'story_subtitle', 'story_narrate', 'story_announce'])
  const allExercises = [...exercises, ...Object.values(G1_STORY_PROJECTS).map((project) => project.storyExercise!)]

  function sayChoicesOf(exercise: StoryPracticeExercise) {
    return exercise.sayChoices ?? sourceStepFor(exercise)?.step.sayChoices ?? []
  }

  function collectLineIds(blocks: ProgramBlock[], into = new Set<string>()): Set<string> {
    for (const block of blocks) {
      if (LINE_BLOCK_TYPES.has(block.type) && typeof block.line === 'string') into.add(block.line)
      for (const nested of [block.body, block.elseBody, block.bodyB, block.then, block.else]) {
        if (nested) collectLineIds(nested, into)
      }
    }
    return into
  }

  /** Line ids a check requires, read off the check's own id/label. */
  function requiredLineIds(check: { id: string; label: string }, choices: { id: string; text: string }[]): string[] {
    if (check.id === 'announcement' || check.id === 'announce_before_move' || check.id === 'announce_after_move') {
      const quoted = /"([^"]+)"/.exec(check.label)
      if (!quoted) return []
      // OPS-069：标签可能显示中文台词而非内部 id，先按台词文本反查 id。
      const byText = choices.find((choice) => choice.text === quoted[1])
      return [byText?.id ?? quoted[1]]
    }
    const said = /^said_(fox|rabbit)_(.+)$/.exec(check.id)
    if (said) return [said[2]]
    if (check.id.startsWith('lines_')) {
      return check.label.replace('台词顺序：', '').split(' → ').filter(Boolean)
    }
    return []
  }

  it('every line id a check or a solution uses is offered in that exercise’s dropdown', () => {
    for (const exercise of allExercises) {
      const choices = sayChoicesOf(exercise)
      const ids = new Set(choices.map((choice) => choice.id))
      const texts = new Set(choices.map((choice) => choice.text))
      for (const expected of exercise.dialogueExpected ?? []) {
        expect(texts.has(expected.text), `${exercise.id} dialogue line “${expected.text}” not in sayChoices`).toBe(true)
      }
      const checks = [...(exercise.practiceGoal?.checks ?? [])]
      if (exercise.practiceGoal?.extension) checks.push(exercise.practiceGoal.extension)
      for (const check of checks) {
        for (const lineId of requiredLineIds(check, choices)) {
          expect(ids.has(lineId), `${exercise.id} check ${check.id} requires line “${lineId}” not in sayChoices`).toBe(true)
        }
      }
      const programs = [
        ...(exercise.solutions ?? []),
        ...(exercise.counterExamples ?? []).map((counter) => counter.program),
        exercise.starterBlocks,
      ]
      for (const program of programs) {
        for (const lineId of collectLineIds(program)) {
          expect(ids.has(lineId), `${exercise.id} program uses line “${lineId}” not in sayChoices`).toBe(true)
        }
      }
    }
  })

  it('the G1-U1 project names the ending line in its goals, suggestions and hints', () => {
    const project = G1_STORY_PROJECTS['G1-U1']
    const exercise = project.storyExercise!
    const ending = '他们一起迎来了森林的夜晚。'
    expect(project.goals[2]).toContain(ending)
    expect(project.suggestions[2]).toContain(ending)
    expect(project.objectiveAcceptance[2]).toContain(ending)
    expect(exercise.hints[2]).toContain(ending)
  })

  it('choosing each line block by block from the dropdown passes the U1 project', () => {
    const exercise = G1_STORY_PROJECTS['G1-U1'].storyExercise!
    const solution = exercise.solutions![0]
    expect(evaluateG1StoryPractice(exercise, solution, clicksFor(exercise, solution)).passed).toBe(true)
  })

  it('missing the ending announcement fails the U1 project with the Chinese line, not the enum id', () => {
    const exercise = G1_STORY_PROJECTS['G1-U1'].storyExercise!
    const solution = exercise.solutions![0]
    const withoutEnding = JSON.parse(JSON.stringify(solution)) as ProgramBlock[]
    const announce = withoutEnding.find((block) => block.type === 'story_announce')
    expect(announce).toBeDefined()
    // 选了下拉里另一句台词作结局播报：结构完整，但缺正确的结局播报。
    announce!.line = 'finale-caption'
    const result = evaluateG1StoryPractice(exercise, withoutEnding, clicksFor(exercise, withoutEnding))
    expect(result.passed).toBe(false)
    expect(result.failure).toBe('no_announcement')
    expect(result.message).toContain('他们一起迎来了森林的夜晚。')
    expect(result.message).not.toContain('end-happy')
  })
})
