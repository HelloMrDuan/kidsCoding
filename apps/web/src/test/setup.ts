import '@testing-library/jest-dom/vitest'

// jsdom has no Web Locks; provide an in-process per-name mutex with the
// same serialisation contract so exclusive legacy claims run their real
// code path in unit tests (browsers provide navigator.locks natively).
// Node 22 (CI) exposes a partial `navigator` whose `locks` is not a
// usable LockManager, so presence of the property is not enough: install
// the mutex whenever `locks.request` is not callable, and verify the
// install actually stuck (a getter-only or non-extensible navigator
// needs the global replaced, preserving its prototype and own props).
const nav = typeof navigator !== 'undefined' ? navigator : undefined
if (nav && typeof nav.locks?.request !== 'function') {
  const tails = new Map<string, Promise<unknown>>()
  const locks = {
    request<T>(name: string, callback: () => Promise<T> | T): Promise<T> {
      const prior = tails.get(name) ?? Promise.resolve()
      const run = prior.then(() => callback())
      tails.set(name, run.catch(() => undefined))
      return run
    },
  }
  try {
    Object.defineProperty(nav, 'locks', { value: locks, configurable: true })
  } catch {
    // Fall through to replacing the global below.
  }
  if (typeof nav.locks?.request !== 'function') {
    const replacement = Object.create(Object.getPrototypeOf(nav)) as Navigator
    Object.defineProperty(replacement, 'locks', { value: locks, configurable: true })
    for (const key of Object.keys(nav)) {
      if (key !== 'locks') {
        Object.defineProperty(replacement, key, {
          value: (nav as unknown as Record<string, unknown>)[key],
          configurable: true,
          enumerable: true,
        })
      }
    }
    Object.defineProperty(globalThis, 'navigator', {
      value: replacement,
      configurable: true,
      writable: true,
    })
  }
}
