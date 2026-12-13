'use client'

import { usePathname } from 'next/navigation'
import { isPracticeWorkbenchPath } from '@/features/practice/practice-workbench-scope'
import { AppShell } from '@/features/ui/app-shell'

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return pathname && isPracticeWorkbenchPath(pathname) ? children : <AppShell>{children}</AppShell>
}
