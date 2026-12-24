import { earlyLessons } from './p0-u2-early-lessons'
import { lateLessons } from './p0-u2-late-lessons'
import { p0U3FirstLesson } from './p0-u3-l01-lesson'
import { p0U4FirstLesson } from './p0-u4-l01-lesson'
import { u3EarlyLessons } from './p0-u3-early-lessons'
import { u3MiddleLessons } from './p0-u3-middle-lessons'
import { u3LateLessons } from './p0-u3-late-lessons'
import { p0U1Project, U1_PROJECT_ID } from './p0-u1-project'
import { u4EarlyLessons } from './p0-u4-early-lessons'
import { u4MiddleLessons } from './p0-u4-middle-lessons'
import { u4LateLessons } from './p0-u4-late-lessons'
import { p1U1EarlyLessons } from './p1-u1-early-lessons'
import { p1U1LateLessons } from './p1-u1-late-lessons'
import { p1U2EarlyLessons } from './p1-u2-early-lessons'
import { p1U2LateLessons } from './p1-u2-late-lessons'
import { UNIT_PROJECT_ID, U3_PROJECT_ID, U4_PROJECT_ID, P1_U1_PROJECT_ID, P1_U2_PROJECT_ID, type PythonUnitLesson } from './p0-u2-unit-model'

// Keep the U2 export scoped for its existing audio handoff.
export const pythonUnitLessons: readonly PythonUnitLesson[] = [...earlyLessons, ...lateLessons]
export const pythonU3Lessons: readonly PythonUnitLesson[] = [p0U3FirstLesson, ...u3EarlyLessons, ...u3MiddleLessons, ...u3LateLessons]
export const pythonU4Lessons: readonly PythonUnitLesson[] = [p0U4FirstLesson, ...u4EarlyLessons, ...u4MiddleLessons, ...u4LateLessons]
export const pythonP1ArtLessons: readonly PythonUnitLesson[] = [...p1U1EarlyLessons, ...p1U1LateLessons]
export const pythonP1CaveLessons: readonly PythonUnitLesson[] = [...p1U2EarlyLessons, ...p1U2LateLessons]
const allLessons = [p0U1Project, ...pythonUnitLessons, ...pythonU3Lessons, ...pythonU4Lessons, ...pythonP1ArtLessons, ...pythonP1CaveLessons]
const projects = { 'P0-U1':U1_PROJECT_ID, 'P0-U2': UNIT_PROJECT_ID, 'P0-U3': U3_PROJECT_ID, 'P0-U4':U4_PROJECT_ID, 'P1-U1':P1_U1_PROJECT_ID, 'P1-U2':P1_U2_PROJECT_ID } as const

function projectUnit(id: string) {
  return Object.entries(projects).find(([, project]) => project === id)?.[0]
}

export function getPythonUnitLesson(id: string) {
  return allLessons.find(lesson => lesson.id === id)
}

export function getPythonUnitProject(unitId: string) {
  const id = Object.entries(projects).find(([unit]) => unit === unitId)?.[1]
  return id ? getPythonUnitLesson(id) : undefined
}

export function isPythonUnitProject(id: string) {
  return projectUnit(id) !== undefined
}

export function pythonUnitClassroomHref(id: string) {
  const unit = projectUnit(id)
  return unit ? `/learn/practice/unit/${unit}` : `/learn/python-lab/${id}`
}

export function pythonUnitDetailHref(id: string) {
  const unit = projectUnit(id)
  return `/learn/catalog/${unit ? `${unit}-L06` : id}`
}

export function pythonUnitVoice(id: string, cue: string, text: string) {
  return { audioKey: `${id}/${cue}`, text, speaker: 'xiaoxiao', staticOnly: true } as const
}
