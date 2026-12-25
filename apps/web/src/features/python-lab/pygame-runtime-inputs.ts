/** OPS-112 P1 U3/U4 lesson input data. Trusted lesson code still chooses which
 * fields apply. Never concatenate inputs with source or pass expected output,
 * identities, credentials or other classroom state into a runtime.
 */
export type PygameInputs = Partial<{
  frames: number
  start_x: number
  speed: number
  step_ms: number
  command: string
  scenario: string
  keys: string[]
  scenes: string[]
}>

const integerKeys = new Set(['frames', 'start_x', 'speed', 'step_ms'])
const textKeys = new Set(['command', 'scenario'])
const listKeys = new Set(['keys', 'scenes'])

/** Matches the existing UnitField size/type contract. Returns an independent
 * snapshot of known fields only. Null, extra keys, sparse arrays, mixed types,
 * and non-finite/out-of-range values fail closed before resource loading.
 */
export function copyPygameInputs(value: unknown): PygameInputs | undefined {
  if (value === undefined) return {}
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return
  try {
    const proto = Object.getPrototypeOf(value)
    if (proto !== null && proto !== Object.prototype) return
    const keys = Reflect.ownKeys(value)
    if (keys.length > 8) return
    const result: Record<string, number | string | string[]> = {}
    for (const key of keys) {
      if (typeof key !== 'string') return
      const property = Object.getOwnPropertyDescriptor(value, key)
      if (!property || !('value' in property) || !property.enumerable) return
      const data: unknown = property.value
      if (integerKeys.has(key)) {
        if (typeof data !== 'number' || !Number.isSafeInteger(data) || Math.abs(data) > 10_000) return
        result[key] = data
      } else if (textKeys.has(key)) {
        if (typeof data !== 'string' || data.length > 160) return
        result[key] = data
      } else if (listKeys.has(key)) {
        if (!Array.isArray(data) || data.length > 12 || Reflect.ownKeys(data).length !== data.length + 1) return
        const list: string[] = []
        for (let i = 0; i < data.length; i++) {
          const entry = Object.getOwnPropertyDescriptor(data, String(i))
          if (!entry || !('value' in entry) || typeof entry.value !== 'string' || entry.value.length === 0 || entry.value.length > 32) return
          list.push(entry.value)
        }
        result[key] = list
      } else return
    }
    return result
  } catch { return undefined }
}
