// Finite cases from the OPS-096 dynamic-feedback audit. Programs and selections
// are inputs to the real engines; the teaching text is produced by the stages' builders.
import type { GridLesson } from '@/content/curriculum/g0-u1-grid-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { checkEventGoal, type EventScripts } from '@/features/lessons/event/event-engine'
import { eventFeedbackVoice, eventTeachingFeedback } from '@/features/lessons/event-v3/event-v3-feedback'
import { getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { eventStepGoal, eventStepScripts } from '@/features/lessons/event-v3/event-v3-run-adapter'
import { runGridProgram } from '@/features/lessons/grid/grid-engine'
import { stepLevel } from '@/features/lessons/grid/grid-lab'
import { gridStarterProgram } from '@/features/lessons/grid-v3/grid-v3-draft'
import { gridFeedbackVoice, gridTeachingFeedback } from '@/features/lessons/grid-v3/grid-v3-feedback'
import { getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'
import { getPracticeExerciseById, getUnitPracticeProject } from '@/features/practice/practice-registry'
import { gridPracticeLesson } from '@/features/practice/practice-v3'
import { projectAsPracticeExercise } from '@/features/practice/unit-project-exercise'

import { createPlanBuilder } from './ops-059-audio-source-core'

const practiceCases = [
  ['163649f2', 'G0-U1-L03/advanced'],
  ['dfc31cb4', 'G0-U3-L02/basic'], // Prior text-based reuse estimate must be checked against the actual actor.
  ['ae18f9a0', 'G0-U3-L02/creative'],
  ['02e8c232', 'G0-U4-L01/advanced'],
  ['0f5d9c5d', 'G0-U4-L01/creative'],
  ['9aedd74d', 'G0-U4-L04/creative'],
] as const

const blocks = (...types: string[]): ProgramBlock[] => types.map((type) => ({ type }))
const forestCard = blocks('when_start', 'move_up', 'move_up', 'move_up', 'move_right_cell', 'pick_key',
  'move_right_cell', 'move_right_cell', 'open_door', 'move_right_cell', 'move_right_cell')

export function enumerateOps098Feedback() {
  const builder = createPlanBuilder()
  const { add } = builder
  builder.family = 'ops-098-dynamic-feedback'

  function gridCase(id: string, lesson: GridLesson, stepIndex: number, program?: ProgramBlock[], goalIndex?: number) {
    const step = lesson.steps[stepIndex]
    if (!step) throw new Error(`OPS-098 ${id}: missing grid step`)
    const goal = goalIndex === undefined ? undefined : step.creative?.goalChoices[goalIndex]
    if (goalIndex !== undefined && !goal) throw new Error(`OPS-098 ${id}: missing creative goal`)
    const level = stepLevel(step, goal ? { creative: { [step.id]: { goal } } } : {})
    const input = program ?? gridStarterProgram(step)
    const run = runGridProgram(level, input)
    const feedback = gridTeachingFeedback({ diagnoses: lesson.diagnoses, step, run, blocks: input,
      guess: null, observedHere: true, actor: step.level.actor })
    const voice = gridFeedbackVoice(feedback.tone)
    if (!voice) throw new Error(`OPS-098 ${id}: grid feedback has no read-aloud control`)
    add(lesson.id, lesson.title, voice.category, voice.speaker, feedback.text, `${step.id}/ops098/${id}`, step.id, stepIndex)
  }

  for (const [id, exerciseId] of practiceCases) {
    const exercise = getPracticeExerciseById(exerciseId)
    if (exercise?.engine !== 'grid') throw new Error(`OPS-098 ${id}: missing grid exercise ${exerciseId}`)
    gridCase(id, gridPracticeLesson(exercise), 0)
  }

  const project = getUnitPracticeProject('G0-U1')
  if (!project) throw new Error('OPS-098 missing G0-U1 project')
  const projectExercise = projectAsPracticeExercise(project)
  if (projectExercise.engine !== 'grid') throw new Error('OPS-098 expected a grid project for G0-U1')
  gridCase('f05a52de', gridPracticeLesson(projectExercise), 0)

  function classroom(id: string) {
    const lesson = getGridV3Lesson(id)
    if (!lesson) throw new Error(`OPS-098 missing grid classroom ${id}`)
    return lesson
  }
  gridCase('bb4e7250', classroom('G0-U1-L01'), 4, blocks('when_start', ...Array<string>(4).fill('move_right_cell')), 1)
  gridCase('f58bf68a', classroom('G0-U1-L02'), 4, blocks('when_start', 'move_up', 'move_up'), 0)
  const forestLesson = classroom('G0-U1-L06')
  const completeForestCard = [...forestCard, ...blocks('move_down', 'move_down', 'move_down')]
  gridCase('b8816b61', forestLesson, 4, completeForestCard, 3)
  // The same saved path stops three cells below the newly selected top-row goal.
  gridCase('a2d72d50', forestLesson, 4, completeForestCard, 0)
  const fence = classroom('G0-U3-L05')
  const fenceProgram = gridStarterProgram(fence.steps[1])
  gridCase('5017e9a3', fence, 1, [...fenceProgram, { type: 'turn_right', disconnected: true }])

  const event = getEventV3Lesson('G0-U2-L04')
  const eventStep = event?.steps[4]
  if (!event || !eventStep) throw new Error('OPS-098 missing G0-U2-L04 creative step')
  const { goal, checkPlan } = eventStepGoal(eventStep, 'frog')
  const programs: EventScripts = {
    fox: [{ type: 'when_start' }, { type: 'enter_stage' }, { type: 'say_hello' }],
    frog: [{ type: 'when_clicked' }, { type: 'enter_stage' }, { type: 'say_hello' }],
  }
  const scripts = eventStepScripts(eventStep, { programs: { [eventStep.id]: programs } })
  const check = checkEventGoal(eventStep.level, scripts, goal.expectations, goal.probes)
  const feedback = eventTeachingFeedback({ lesson: event, step: eventStep, check, checkPlan, guess: null, observedHere: true })
  const voice = eventFeedbackVoice(feedback.tone)
  if (!check.passed || !voice) throw new Error('OPS-098 creative event fixture failed its real check')
  add(event.id, event.title, voice.category, voice.speaker, feedback.text, `${eventStep.id}/ops098/e2148c45`, eventStep.id, 4)

  return builder.entries
}
