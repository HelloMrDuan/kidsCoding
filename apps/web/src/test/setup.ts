import '@testing-library/jest-dom/vitest'

// jsdom has no Web Locks; provide an in-process per-name mutex with the
// same serialisation contract so exclusive legacy claims run their real
// code path in unit tests (browsers provide navigator.locks natively).
// CI runs Node 20, which has no global `navigator` at all (added in
// Node 21; `navigator.locks` only in Node 24.5), so the mutex must be
// installed whenever `locks.request` is not callable — including when
// `navigator` itself is absent — and the install verified (a
// getter-only or non-extensible navigator needs the global replaced,
// preserving its prototype and own props).
const nav = typeof navigator !== 'undefined' ? navigator : undefined
if (typeof nav?.locks?.request !== 'function') {
  const tails = new Map<string, Promise<unknown>>()
  const locks = {
    request<T>(name: string, callback: () => Promise<T> | T): Promise<T> {
      const prior = tails.get(name) ?? Promise.resolve()
      const run = prior.then(() => callback())
      tails.set(name, run.catch(() => undefined))
      return run
    },
  }
  if (!nav) {
    Object.defineProperty(globalThis, 'navigator', {
      value: { locks },
      configurable: true,
      writable: true,
    })
  } else {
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
}
