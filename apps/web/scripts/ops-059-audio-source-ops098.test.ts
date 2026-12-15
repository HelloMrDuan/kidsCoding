import { describe, expect, it } from 'vitest'

import manifest from '../public/audio/coach/manifest.json'
import recorded from './ops-059-audio-source-ops098-recorded.json'
import { enumerateOps098Feedback } from './ops-059-audio-source-ops098'

const entries = enumerateOps098Feedback()
const byId = new Map(entries.map((entry) => [entry.audioKey.split('/').at(-1), entry]))

// These are the recorded first-pass scenarios, including the original reuse control.
const scope = [
  'f05a52de', '163649f2', 'dfc31cb4', 'ae18f9a0', '02e8c232', '0f5d9c5d', '9aedd74d',
  'bb4e7250', 'f58bf68a', 'a2d72d50', 'b8816b61', 'e2148c45', '5017e9a3',
]

describe('OPS-098 finite feedback cases', () => {
  it('integrates the six reviewed clips under their exact content hashes', () => {
    const recordedEntries = manifest.entries.filter((entry) => 'family' in entry && entry.family === 'ops-098-dynamic-feedback')
    const keys = recorded.entries.map((entry) => entry.audioKey).sort()
    expect(keys).toHaveLength(6)
    expect(recordedEntries.map((entry) => entry.audioKey).sort()).toEqual(keys)
    for (const row of recorded.entries) {
      const entry = recordedEntries.find((candidate) => candidate.audioKey === row.audioKey)
      const source = byId.get(row.audioKey.split('/').at(-1))!
      expect(entry).toMatchObject({ hash: row.hash, available: true, speaker: source.speaker, text: source.text })
    }
  })
  it('stays within the audited scenarios', () => {
    expect(entries).toHaveLength(scope.length)
    expect([...byId.keys()].sort()).toEqual([...scope].sort())
  })

  it('uses the actual actor even when the historical audit recorded a different actor', () => {
    expect(byId.get('dfc31cb4')).toMatchObject({ speaker: 'xiaoxiao', category: 'error',
      text: '小兔子停下了，但还没到目标：往右还差 4 格。' })
    expect(byId.get('ae18f9a0')).toMatchObject({ speaker: 'xiaoxiao', category: 'error',
      text: '小兔子停下了，但还没到目标：往右还差 2 格。' })
  })

  it('reports the actual steps when passing and the actual direction after switching goals', () => {
    expect(byId.get('b8816b61')).toMatchObject({ speaker: 'xiaoyi', category: 'completion',
      text: '到达目标！一共走了 11 格。' })
    expect(byId.get('a2d72d50')).toMatchObject({ speaker: 'xiaoxiao', category: 'error',
      text: '还没到蘑菇屋，看看还差几格。（小狐狸停下了，但还没到目标：往上还差 3 格。）' })
  })

  it('retains the event check order and disconnected-block explanation', () => {
    expect(byId.get('e2148c45')).toMatchObject({ speaker: 'xiaoyi', category: 'completion',
      text: '检查通过：按开始旗 ，然后 点小青蛙 ，然后 点小狐狸 ，然后 点小鸟 ，然后 点小兔子，每一步都和目标一样。' })
    expect(byId.get('5017e9a3')).toMatchObject({ speaker: 'xiaoxiao', category: 'error',
      text: '有积木没接在“开始时”下面，掉队的积木不会运行。' })
  })
})
