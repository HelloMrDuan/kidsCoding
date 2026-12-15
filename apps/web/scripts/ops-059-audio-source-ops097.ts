import { L02_CONTRACT } from '@/features/lessons/g2-u3-l02/contract'
import { L03_CONTRACT } from '@/features/lessons/g2-u3-l03/contract'
import { L04_CONTRACT } from '@/features/lessons/g2-u3-l04/contract'
import { L05_CONTRACT } from '@/features/lessons/g2-u3-l05/contract'
import { L06_CONTRACT } from '@/features/lessons/g2-u3-l06/contract'
import type { LessonContract } from '@/features/lessons/workspace/lesson-contract'
import type { PracticeExercise } from '@/features/practice/practice-model'
import { listPracticeLessons, getUnitPracticeProject } from '@/features/practice/practice-registry'
import { selectPracticeRunner } from '@/features/practice/practice-runner-select'
import { projectAsPracticeExercise } from '@/features/practice/unit-project-exercise'
import { practiceContract, practiceLessonId } from '@/features/practice/workspace-practice'

import type { PlanBuilder } from './ops-059-audio-source-core'

// Only G2-U3-L02–L06 and their practice/project contracts are in OPS-097.
const classroomContracts = new Map([
  L02_CONTRACT, L03_CONTRACT, L04_CONTRACT, L05_CONTRACT, L06_CONTRACT,
].map((contract) => [contract.lessonId, contract]))

export function appendOps097WorkspaceHints(builder: PlanBuilder) {
  function addHints(contract: LessonContract) {
    // LessonWorkspace reads structured hints first when the contract supplies them.
    const texts = contract.structuredHints?.length
      ? contract.structuredHints.map((hint) => hint.text)
      : contract.hints
    if (!builder.lessons.some((lesson) => lesson.lessonId === contract.lessonId)) {
      builder.lessons.push({ lessonId: contract.lessonId, title: contract.title, steps: 0, counts: {} })
    }
    for (const [index, text] of texts.entries()) {
      const suffix = `hint-${index + 1}`
      const key = `${contract.lessonId}/${suffix}`
      if (builder.seenKeys.has(key)) throw new Error(`OPS-097 duplicate audio key: ${key}`)
      builder.add(contract.lessonId, contract.title, 'hint', 'xiaoxiao', text, suffix)
      if (!builder.seenKeys.has(key)) throw new Error(`OPS-097 empty hint: ${key}`)
    }
  }

  function addPracticeHints(exercise: PracticeExercise, project: boolean) {
    const selected = selectPracticeRunner(exercise, project)
    if (selected.runner !== 'WorkspacePracticeRunner') return
    const item = selected.exercise
    const base = classroomContracts.get(item.sourceLessonId)
    if (!base) throw new Error(`OPS-097 missing classroom contract: ${item.sourceLessonId}`)
    const lessonId = item.draftId ?? practiceLessonId(item.sourceLessonId, item.kind)
    addHints(practiceContract(base, { ...item, lessonId: item.sourceLessonId }, lessonId))
  }

  const previousFamily = builder.family
  try {
    builder.family = 'workspace-classroom-hint'
    for (const contract of classroomContracts.values()) addHints(contract)
    builder.family = 'workspace-practice-hint'
    for (const level of listPracticeLessons('G2-U3')) {
      for (const exercise of level.exercises) addPracticeHints(exercise, false)
    }
    const project = getUnitPracticeProject('G2-U3')
    if (!project) throw new Error('OPS-097 missing G2-U3 project')
    builder.family = 'workspace-project-hint'
    addPracticeHints(projectAsPracticeExercise(project), true)
  } finally {
    builder.family = previousFamily
  }
}
