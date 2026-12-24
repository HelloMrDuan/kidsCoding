export function usesPracticeWorkbench(lessonId: string): boolean {
  return /^G[0-3]-U[1-4]-L0[1-6]$/.test(lessonId) && lessonId !== 'G2-U2-L02'
}

export function isPracticeWorkbenchPath(pathname: string): boolean {
  if (/^\/learn\/practice\/unit\/(?:G[0-3]-U[1-4]|P0-U[1-4]|P1-U[12])\/?$/.test(pathname)) return true
  const lessonId = /^\/learn\/practice\/([^/]+)\/?$/.exec(pathname)?.[1]
  return lessonId !== undefined && usesPracticeWorkbench(lessonId)
}
