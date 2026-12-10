import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { evaluateG2U1L02, g2u1L02, observedPrediction } from '@/content/curriculum/g2-u1-scratch-lessons'
import { decodeSampleArchive } from '@/features/scratch-g2/scratch-g2-draft'
import { observeCatCostumes } from './cat-costumes-runtime'

function starter() {
  return decodeSampleArchive(readFileSync(`public${g2u1L02.sample}`, 'utf8'))
}

async function editedProject() {
  const zip = await JSZip.loadAsync(starter())
  const project = JSON.parse(await zip.file('project.json')!.async('string'))
  const cat = project.targets.find((target: { name: string }) => target.name === '小橘猫')
  const bird = project.targets.find((target: { name: string }) => target.name === '小鸟')
  cat.blocks.cat_costume_menu.fields.COSTUME[0] = '挥手'
  cat.blocks.cat_repeat.inputs.TIMES[1][1] = '3'
  bird.blocks.bird_costume_menu.fields.COSTUME[0] = '展翅'
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'arraybuffer' })
}

describe('Cat costumes in the real Scratch VM', () => {
  it('checks the prediction, counts one dance change and refuses unfinished exercises', async () => {
    const { observations, reachedFrameCap } = await observeCatCostumes(starter())
    expect(reachedFrameCap).toBe(false)
    expect(observations.clickCostumeChanges['小橘猫']).toBe(1)
    expect(observedPrediction(g2u1L02.id, observations)).toBe('变成挥手')
    expect(evaluateG2U1L02(observations)).toEqual({ practiceA: false, practiceB: false, debug: true, create: false })
  }, 30_000)

  it('observes the actual flag and click effects of an edited project', async () => {
    const { observations, reachedFrameCap } = await observeCatCostumes(await editedProject())
    expect(reachedFrameCap).toBe(false)
    expect(observations.costumesAfterRun).toEqual({ 小橘猫: '挥手', 小鸟: '展翅' })
    expect(observations.clickCostumeChanges['小橘猫']).toBe(3)
    expect(evaluateG2U1L02(observations)).toEqual({ practiceA: true, practiceB: true, debug: true, create: true })
  }, 30_000)
})
