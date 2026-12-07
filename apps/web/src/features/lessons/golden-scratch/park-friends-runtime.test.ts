import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { decodeSampleArchive } from '@/features/scratch-g2/scratch-g2-draft'
import { observeParkFriends } from './park-friends-runtime'

function starter() {
  return decodeSampleArchive(readFileSync(resolve('public/scratch-samples/g2-u1-l01-park-friends.sb3.b64'), 'utf8'))
}

describe('park friends runs the current Scratch project', () => {
  it('observes the unfinished starter in the real VM', async () => {
    const result = await observeParkFriends(starter())
    expect(result).toMatchObject({
      catLine: '你好！我是小橘猫。',
      birdLine: '叽叽！我想回到鸟窝。',
      birdPosition: { x: -150, y: 110 },
      stageHasPosition: false,
      stageMotionOpcodes: [],
      reachedFrameCap: false,
    })
  }, 30_000)

  it('observes the edited bird position and cat line from the .sb3', async () => {
    const zip = await JSZip.loadAsync(starter())
    const json = JSON.parse(await zip.file('project.json')!.async('string'))
    const cat = json.targets.find((target: { name: string }) => target.name === '小橘猫')
    const bird = json.targets.find((target: { name: string }) => target.name === '小鸟')
    bird.blocks.bird_goto.inputs.X[1][1] = '110'
    bird.blocks.bird_goto.inputs.Y[1][1] = '60'
    cat.blocks.cat_say.inputs.MESSAGE[1][1] = '快看，小鸟回到了树上的鸟窝！'
    zip.file('project.json', JSON.stringify(json))
    const result = await observeParkFriends(await zip.generateAsync({ type: 'arraybuffer' }))
    expect(result).toMatchObject({
      catLine: '快看，小鸟回到了树上的鸟窝！',
      birdLine: '叽叽！我想回到鸟窝。',
      birdPosition: { x: 110, y: 60 },
      stageHasPosition: false,
      stageMotionOpcodes: [],
      reachedFrameCap: false,
    })
  }, 30_000)
})
