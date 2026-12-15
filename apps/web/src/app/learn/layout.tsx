'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ClassroomReturnContext } from '@/features/lessons/workspace/classroom-return'
import { isPracticeWorkbenchPath } from '@/features/practice/practice-workbench-scope'
import { AppShell } from '@/features/ui/app-shell'

function isImmersiveClassroomPath(pathname: string): boolean {
  return /^\/learn\/story-lab\/G1-U[1-4]-L0[1-6]\/golden\/?$/.test(pathname) ||
    /^\/learn\/scratch-lab\/G[23]-U[1-4]-L0[1-6]\/golden\/?$/.test(pathname) ||
    /^\/learn\/scratch-lab\/(?:G2-U[1-4]-L0[1-6]|G3-U1-L02)\/?$/.test(pathname) ||
    /^\/learn\/g2-u4-l0[1-6]\/?$/.test(pathname) ||
    /^\/learn\/python-lab\/P[0-9]-U[1-4]-L0[1-6]\/?$/.test(pathname)
}

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname) {
    if (isPracticeWorkbenchPath(pathname) || isImmersiveClassroomPath(pathname) || /^\/learn\/dance-show\/?$/.test(pathname)) return children

    const scratchLesson = /^\/learn\/(g2-u3-l0[2-6])\/?$/.exec(pathname)?.[1]
    const pythonLesson = /^\/learn\/ai-python-lab-(u3-l0[2-6]|u4-l0[12])\/A1-([^/]+)\/?$/.exec(pathname)
    const lessonId = scratchLesson?.toUpperCase() ??
      (pythonLesson && pythonLesson[1].toUpperCase() === pythonLesson[2] ? `A1-${pythonLesson[2]}` : null)
    if (lessonId) {
      return (
        <ClassroomReturnContext.Provider value={`/learn/catalog/${lessonId}`}>
          {scratchLesson ? <div className="kc-page-main">{children}</div> : children}
        </ClassroomReturnContext.Provider>
      )
    }

    const labLesson = /^\/learn\/(?:ai-python-lab\/(A1-U1-L0[1-5])|ai-python-lab-u1-l06\/(A1-U1-L06)|ai-python-lab-u3\/(A1-U3-L0[1-6]))\/?$/.exec(pathname)
    if (labLesson) {
      const id = labLesson[1] ?? labLesson[2] ?? labLesson[3]
      return (
        <>
          <div className="mx-auto max-w-3xl px-4 pt-4">
            <Link href={`/learn/catalog/${id}`} className="kc-action-surface kc-btn-outline kc-btn-sm">
              ← 返回课程介绍
            </Link>
          </div>
          {children}
        </>
      )
    }
  }
  return <AppShell>{children}</AppShell>
}
