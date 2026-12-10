export const legacyG2NextLesson = {
  'G2-U1-L02': 'G2-U1-L03',
  'G2-U1-L04': 'G2-U1-L05',
  'G2-U1-L05': 'G2-U1-L06',
  'G2-U1-L06': 'G2-U2-L01',
  'G2-U2-L01': 'G2-U2-L02',
  'G2-U2-L03': 'G2-U2-L04',
  'G2-U2-L04': 'G2-U2-L05',
  'G2-U2-L05': 'G2-U2-L06',
  'G2-U2-L06': 'G2-U3-L01',
  'G2-U3-L01': 'G2-U3-L02',
} as const

export type LegacyG2GoldenId = keyof typeof legacyG2NextLesson

export function isLegacyG2GoldenId(id: string): id is LegacyG2GoldenId {
  return Object.hasOwn(legacyG2NextLesson, id)
}
