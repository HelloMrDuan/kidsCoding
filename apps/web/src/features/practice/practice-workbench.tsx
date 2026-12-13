'use client'

import { createContext, useContext, type ReactNode } from 'react'

import './practice-workbench.css'

export const PracticeWorkbenchContext = createContext<{
  backHref: string
  navigation?: ReactNode
  projectTask?: ReactNode
  workspaceRecord?: ReactNode
} | null>(null)

export function PracticeWorkbenchBar({ children }: { children?: ReactNode }) {
  const { navigation } = useContext(PracticeWorkbenchContext) ?? {}
  if (!navigation && !children) return null
  return <div className="kc-practice-bar">{navigation}{children}</div>
}
