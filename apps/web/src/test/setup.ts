import '@testing-library/jest-dom/vitest'

// jsdom has no Web Locks; provide an in-process per-name mutex with the
// same serialisation contract so exclusive legacy claims run their real
// code path in unit tests (browsers provide navigator.locks natively).
if (typeof navigator !== 'undefined' && !('locks' in navigator)) {
  const tails = new Map<string, Promise<unknown>>()
  const locks = {
    request<T>(name: string, callback: () => Promise<T> | T): Promise<T> {
      const prior = tails.get(name) ?? Promise.resolve()
      const run = prior.then(() => callback())
      tails.set(name, run.catch(() => undefined))
      return run
    },
  }
  Object.defineProperty(navigator, 'locks', { value: locks, configurable: true })
}
