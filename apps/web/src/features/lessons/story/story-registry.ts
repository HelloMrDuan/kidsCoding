/**
 * RELEASE-105 G1 story lesson registry.
 *
 * New lessons live in their unit files; L01/L02 stay in their original
 * registry and classroom. The route resolves through these two functions so a
 * new unit is data, not a new classroom.
 */
import { getStoryLesson as getOriginalStoryLesson } from '@/content/curriculum/g1-u1-story-lessons'

import type { StoryLesson } from './story-model'
import { G1_U1_REST_LESSONS } from './g1-u1-story-lessons-rest'
import { G1_U2_LESSONS } from './g1-u2-story-lessons'
import { G1_U3_LESSONS } from './g1-u3-story-lessons'
import { G1_U4_LESSONS } from './g1-u4-story-lessons'

const NEW_LESSONS = new Map<string, StoryLesson>(
  [...G1_U1_REST_LESSONS, ...G1_U2_LESSONS, ...G1_U3_LESSONS, ...G1_U4_LESSONS].map((lesson) => [lesson.id, lesson]),
)

export function getStoryLesson(id: string): StoryLesson | null {
  return NEW_LESSONS.get(id) ?? null
}

export function getOriginalLesson(id: string) {
  return getOriginalStoryLesson(id)
}

export function listStoryLessons(): StoryLesson[] {
  return [...NEW_LESSONS.values()]
}
