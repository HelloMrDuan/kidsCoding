'use client'

// 把会话绑定到三个槽位组件，得到壳需要的 editorSlot / stageSlot / rolesSlot（引用稳定：每个适配器只创建一次）。
//   const adapter = new LessonL01Adapter()
//   const slots = createL01Slots(adapter)   // { EditorSlot, StageSlot, RolesSlot }
// StageSlot 多拿一条 onStageHost：把舞台框元素交给适配器，真实渲染的沙箱 iframe 显示在舞台框里。

import { useCallback } from 'react'
import type { EditorSlotComponent, RolesSlotComponent, StageSlotComponent, StageSlotProps } from '../../workspace/workspace-slots'
import type { LessonL01Adapter } from '../lesson-adapter'
import { L01EditorSlot, type EditorSlotOptions } from './editor-slot'
import { L01RolesSlot } from './roles-slot'
import { L01StageSlot } from './stage-slot'

export type L01Slots = { EditorSlot: EditorSlotComponent; StageSlot: StageSlotComponent; RolesSlot: RolesSlotComponent }
export type L01SlotOptions = EditorSlotOptions & { embedEngineStatus?: boolean }

export function createL01Slots(adapter: LessonL01Adapter, options: L01SlotOptions = {}): L01Slots {
  const { session } = adapter
  const { embedEngineStatus, ...editorOptions } = options
  const EditorSlot: EditorSlotComponent = props => <L01EditorSlot {...props} {...editorOptions} session={session} />
  const StageSlot: StageSlotComponent = props => (
    <L01StageSlotWithHost {...props} adapter={adapter} embedEngineStatus={embedEngineStatus} />
  )
  const RolesSlot: RolesSlotComponent = props => <L01RolesSlot {...props} session={session} />
  EditorSlot.displayName = 'L01EditorSlot'
  StageSlot.displayName = 'L01StageSlot'
  RolesSlot.displayName = 'L01RolesSlot'
  return { EditorSlot, StageSlot, RolesSlot }
}

function L01StageSlotWithHost(props: StageSlotProps & { adapter: LessonL01Adapter; embedEngineStatus?: boolean }) {
  const { adapter, embedEngineStatus, ...slotProps } = props
  const onStageHost = useCallback((el: HTMLElement | null) => adapter.setStageHost(el), [adapter])
  return <L01StageSlot {...slotProps} session={adapter.session} embedEngineStatus={embedEngineStatus} onStageHost={onStageHost} />
}
