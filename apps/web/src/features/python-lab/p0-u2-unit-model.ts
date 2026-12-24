export type Fixture = number | string | number[] | string[]
export type UnitInputs = Record<string, Fixture>
export type UnitTheme = 'guess' | 'stars' | 'scores' | 'lock' | 'draw' | 'text' | 'packing' | 'words' | 'team-scores' | 'dictionary' | 'library' | 'greeting' | 'calculator' | 'validation' | 'modules' | 'tasks' | 'profile' | 'geometry' | 'cave'

export type UnitCase = { inputs: UnitInputs; output: string }
export type UnitField = { key: string; label: string; kind: 'number' | 'text' | 'raw-text' | 'numbers' | 'texts'; initial: string }
export type PythonUnitLesson = {
  id: string
  title: string
  minutes: number
  theme: UnitTheme
  recap: string
  objectives: readonly string[]
  story: string
  concept: string
  summary: string
  next: { id: string; title: string }
  demo: { source: string; inputs: UnitInputs }
  fields: readonly UnitField[]
  gates: readonly {
    title: string
    prompt: string
    starter: string
    hints: readonly [string, string, string]
    cases: readonly UnitCase[]
  }[]
  practice: { prompt: string; starter: string }
  module?: { name: 'logic'; demo: string; practice: string; gates: readonly string[]; probe?: { source: string; output: string } }
}

export const UNIT_PROJECT_ID = 'P0-U2-PROJECT'
export const U3_PROJECT_ID = 'P0-U3-PROJECT'
export const U4_PROJECT_ID = 'P0-U4-PROJECT'
export const P1_U1_PROJECT_ID = 'P1-U1-PROJECT'
export const P1_U2_PROJECT_ID = 'P1-U2-PROJECT'
export const P1_PILOT_IDS = [
  'P1-U1-L01','P1-U1-L02','P1-U1-L03','P1-U1-L04','P1-U1-L05','P1-U1-L06',P1_U1_PROJECT_ID,
  'P1-U2-L01','P1-U2-L02','P1-U2-L03','P1-U2-L04','P1-U2-L05','P1-U2-L06',P1_U2_PROJECT_ID,
] as const

export function isP1Pilot(id: string): id is typeof P1_PILOT_IDS[number] {
  return (P1_PILOT_IDS as readonly string[]).includes(id)
}
export const PYTHON_U4_PILOT_IDS = ['P0-U4-L02','P0-U4-L03','P0-U4-L04','P0-U4-L05','P0-U4-L06',U4_PROJECT_ID] as const

export function isPythonU4Pilot(id: string): id is typeof PYTHON_U4_PILOT_IDS[number] {
  return (PYTHON_U4_PILOT_IDS as readonly string[]).includes(id)
}
export const PYTHON_U3_PILOT_IDS = ['P0-U3-L01', 'P0-U3-L02', 'P0-U3-L03', 'P0-U3-L04', 'P0-U3-L05', 'P0-U3-L06', U3_PROJECT_ID] as const

export function isPythonU3Pilot(id: string): id is typeof PYTHON_U3_PILOT_IDS[number] {
  return (PYTHON_U3_PILOT_IDS as readonly string[]).includes(id)
}
export const PYTHON_UNIT_PILOT_IDS = ['P0-U2-L02', 'P0-U2-L03', 'P0-U2-L04', 'P0-U2-L05', 'P0-U2-L06', UNIT_PROJECT_ID] as const

export function isPythonUnitPilot(id: string): id is typeof PYTHON_UNIT_PILOT_IDS[number] {
  return (PYTHON_UNIT_PILOT_IDS as readonly string[]).includes(id)
}

export function normalizeOutput(output: string) {
  return output.replaceAll('\r\n', '\n').replace(/\n$/, '')
}

export function readUnitInputs(fields: readonly UnitField[], values: Record<string, string>): UnitInputs {
  const inputs: UnitInputs = {}
  for (const { key, label, kind } of fields) {
    const raw = values[key] ?? ''
    if (raw.length > 160) throw new Error(`${label}最多 160 个字。`)
    if (kind === 'raw-text') { inputs[key] = raw; continue }
    const text = raw.trim()
    const integer = (s: string) => {
      const n = Number(s)
      if (!/^[-+]?\d+$/.test(s) || !Number.isSafeInteger(n) || Math.abs(n) > 10000) throw new Error(`${label}：请输入 −10000 到 10000 之间的整数。`)
      return n
    }
    const parts = text ? text.split(/[,，]/).map(part => part.trim()) : []
    if ((kind === 'texts' || kind === 'numbers') && (parts.length > 12 || parts.some(s => !s || s.length > 32))) {
      throw new Error(`${label}：用逗号分开，最多 12 项，每项 1 到 32 个字。`)
    }
    inputs[key] = kind === 'number' ? integer(text) : kind === 'numbers' ? parts.map(integer) : kind === 'texts' ? parts : text
  }
  return inputs
}

export function exportUnitSource(inputs: UnitInputs, source: string) {
  return `${Object.entries(inputs).map(([key, value]) => `${key} = ${JSON.stringify(value)}`).join('\n')}\n\n${source}\n`
}
