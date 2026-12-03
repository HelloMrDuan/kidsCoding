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
