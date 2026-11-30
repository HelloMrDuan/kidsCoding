'use client'

// G2-U4-L01《游戏规则说明书》正式页面：共享 LessonWorkspace + 本课的 EngineAdapter 与三个槽位。
// 壳负责布局、顶栏、任务抽屉、文件菜单、保存与运行按钮、判定展示；
// 课程只提供契约、适配器（真实 Scratch VM）、编辑 / 舞台 / 角色三个槽位。

import { useMemo, useState } from 'react'
import { LessonWorkspace } from '../../workspace/lesson-workspace'
import { L01_CONTRACT } from '../contract'
import { LessonL01Adapter } from '../lesson-adapter'
import { createL01Slots } from './slots'

export function LessonPage() {
  const [adapter] = useState(() => new LessonL01Adapter())
  const slots = useMemo(
    () => createL01Slots(adapter, { embedLevelNav: true, embedTaskPanel: true, embedEngineStatus: true }),
    [adapter],
  )
  return (
    <LessonWorkspace
      contract={L01_CONTRACT}
      adapter={adapter}
      editorSlot={slots.EditorSlot}
      stageSlot={slots.StageSlot}
      rolesSlot={slots.RolesSlot}
    />
  )
}
