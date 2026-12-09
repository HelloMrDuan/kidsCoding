import type { G2Lesson, G2Task } from '@/content/curriculum/g2-u1-scratch-lessons'
import type { ComponentProps } from 'react'
import type { ScratchCourseEditor, ScratchGoldenCourse } from './scratch-course-editor'

type Activity = ScratchGoldenCourse['activities'][number]

export type LegacyG2Course = {
  badge: string
  activities: readonly Activity[]
  judge: ComponentProps<typeof ScratchCourseEditor>['judge']
}

export function g2Prediction(lesson: G2Lesson, goal: string, hints: Activity['hints']): Activity {
  return {
    title: '先预测，再试一试',
    goal,
    hints,
    prediction: { question: lesson.predict.question, choices: lesson.predict.options },
  }
}

export function g2Activity(task: G2Task, goal: string, hints: Activity['hints']): Activity {
  return { title: task.title, goal, hints }
}
