'use client'

// G2-U3-L03《随机出现的礼物》正式页面：共享 LessonWorkspace + 本课的 EngineAdapter 与三个槽位。
// 壳负责布局、顶栏、任务抽屉、文件菜单、保存与运行按钮、判定展示；
// 课程只提供契约、适配器（真实 Scratch VM）、编辑 / 舞台 / 角色三个槽位。

import { useMemo, useState } from 'react'
import { LessonWorkspace } from '../../workspace/lesson-workspace'
import { practiceDraftStore, withWorkspacePractice, type WorkspacePracticeConfig } from '../../../practice/workspace-practice'
import { L03_CONTRACT } from '../contract'
import { LessonL03Adapter } from '../lesson-adapter'
import { createL03Slots } from './slots'

export function LessonPage() {
  const [adapter] = useState(() => new LessonL03Adapter())
  const slots = useMemo(
    () => createL03Slots(adapter, { embedLevelNav: true, embedTaskPanel: true, embedEngineStatus: true }),
    [adapter],
  )
  return (
    <LessonWorkspace
      contract={L03_CONTRACT}
      adapter={adapter}
      editorSlot={slots.EditorSlot}
      stageSlot={slots.StageSlot}
      rolesSlot={slots.RolesSlot}
    />
  )
}

/** Practice reuses the same session, VM and slots; only the contract, start level and judge differ. */
export function PracticePage({ practice }: { practice: WorkspacePracticeConfig }) {
  const [inner] = useState(() => new LessonL03Adapter())
  const [adapter] = useState(() => withWorkspacePractice(inner, practice))
  const [draftStore] = useState(() => practiceDraftStore(() => practice.onSaved?.()))
  const slots = useMemo(
    () => createL03Slots(inner, { embedLevelNav: false, embedTaskPanel: false, embedEngineStatus: true }),
    [inner],
  )
  return (
    <LessonWorkspace
      contract={practice.contract}
      adapter={adapter}
      draftStore={draftStore}
      editorSlot={slots.EditorSlot}
      stageSlot={slots.StageSlot}
      rolesSlot={slots.RolesSlot}
    />
  )
}
