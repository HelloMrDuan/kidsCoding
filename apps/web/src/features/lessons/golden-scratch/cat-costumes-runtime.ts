import { emptyG2Observations, type G2Observations } from '@/content/curriculum/g2-u1-scratch-lessons'
import { loadVmEngine } from '@/features/lessons/g2-u3-l02/studio/run-trace'

type CostumeTarget = {
  isStage: boolean
  currentCostume: number
  getName(): string
  getCostumes(): { name: string }[]
  getCostumeIndexByName(name: string): number
  setCostume(index: number): void
}

type CostumePrimitive = (args: Record<string, unknown>, utility: { target: CostumeTarget }) => unknown

type CostumeRuntime = {
  targets: CostumeTarget[]
  threads: unknown[]
  currentStepTime: number
  currentMSecs: number
  updateCurrentMSecs(): void
  _primitives: Record<string, CostumePrimitive>
  _step(): void
  startHats(opcode: string, fields: null, target: CostumeTarget): void
}

type CostumeVm = {
  runtime: CostumeRuntime
  attachStorage(storage: unknown): void
  loadProject(bytes: ArrayBuffer): Promise<void>
  greenFlag(): void
  stopAll(): void
  quit?(): void
}

const CAT = '小橘猫'
const BIRD = '小鸟'
const STANDING = '站立'
const WAVE = '挥手'
const FOLDED_WINGS = '收翅'
const FRAME_MS = 1000 / 30
const MAX_FRAMES = 600

function costumeOf(target: CostumeTarget) {
  return target.getCostumes()[target.currentCostume]?.name ?? ''
}

function startWithCostume(target: CostumeTarget, name: string) {
  const index = target.getCostumeIndexByName(name)
  if (index < 0) throw new Error(`请保留${target.getName()}的“${name}”造型，再检查。`)
  target.setCostume(index)
}

export async function observeCatCostumes(bytes: ArrayBuffer, options?: { observeBirdClick?: boolean }): Promise<{
  observations: G2Observations
  reachedFrameCap: boolean
}> {
  const { VirtualMachine, ScratchStorage } = await loadVmEngine()
  const vm: CostumeVm = new VirtualMachine()
  const runtime = vm.runtime
  const observations = emptyG2Observations()

  try {
    vm.attachStorage(new ScratchStorage())
    await vm.loadProject(bytes.slice(0))
    const stage = runtime.targets.find(target => target.isStage)
    const cat = runtime.targets.find(target => target.getName() === CAT)
    const bird = runtime.targets.find(target => target.getName() === BIRD)
    if (!stage || !cat || !bird) throw new Error('请保留舞台、小橘猫和小鸟，再检查。')

    // Drive waits with the isolated VM clock, without changing browser timers.
    let frame = 0
    runtime.currentStepTime = FRAME_MS
    runtime.updateCurrentMSecs = () => { runtime.currentMSecs = Math.round(frame * FRAME_MS) }
    runtime.updateCurrentMSecs()

    async function runToEnd() {
      for (let steps = 1; steps <= MAX_FRAMES && runtime.threads.length > 0; steps++) {
        frame++
        runtime._step()
        if (steps % 30 === 0) await new Promise<void>(resolve => setTimeout(resolve, 0))
      }
      return runtime.threads.length === 0
    }

    // Reset the costumes in the judge VM so a costume selected by hand cannot
    // satisfy the green-flag exercise. The click prediction starts from standing.
    startWithCostume(cat, STANDING)
    startWithCostume(bird, FOLDED_WINGS)
    vm.greenFlag()
    if (!await runToEnd()) return { observations, reachedFrameCap: true }
    observations.costumesAfterRun = { [CAT]: costumeOf(cat), [BIRD]: costumeOf(bird) }

    startWithCostume(cat, STANDING)
    let clicked = cat
    let changes = 0
    for (const opcode of ['looks_nextcostume', 'looks_switchcostumeto']) {
      const original = runtime._primitives[opcode]
      runtime._primitives[opcode] = (args, utility) => {
        const from = costumeOf(utility.target)
        const result = original(args, utility)
        const to = costumeOf(utility.target)
        if (utility.target === clicked && from !== to) {
          if (changes === 0) observations.firstClickTransition[clicked.getName()] = { from, to }
          changes++
        }
        return result
      }
    }
    runtime.startHats('event_whenthisspriteclicked', null, cat)
    if (!await runToEnd()) return { observations, reachedFrameCap: true }
    observations.clickCostumeChanges[CAT] = changes

    // The basic practice also asks the learner to click the bird after the cat.
    if (options?.observeBirdClick) {
      clicked = bird
      changes = 0
      runtime.startHats('event_whenthisspriteclicked', null, bird)
      if (!await runToEnd()) return { observations, reachedFrameCap: true }
      observations.clickCostumeChanges[BIRD] = changes
    }

    // Give the real stage costume primitive the cat's costume name and compare
    // every target's costume around that call. The stage has its own backdrops.
    const targets = [...runtime.targets]
    const before = targets.map(target => target.currentCostume)
    runtime._primitives.looks_switchcostumeto({ COSTUME: WAVE }, { target: stage })
    observations.stageCostumeRejected = cat.getCostumeIndexByName(WAVE) >= 0 &&
      stage.getCostumeIndexByName(WAVE) < 0 &&
      targets.every((target, index) => target.currentCostume === before[index])

    return { observations, reachedFrameCap: false }
  } finally {
    vm.stopAll()
    vm.quit?.()
  }
}
