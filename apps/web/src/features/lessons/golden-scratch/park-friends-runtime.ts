import JSZip from 'jszip'
import { loadVmEngine } from '@/features/lessons/g2-u3-l02/studio/run-trace'

type Target = {
  isStage: boolean
  getName(): string
  x?: number
  y?: number
  blocks?: { _blocks?: Record<string, { opcode?: string } | undefined> }
  costume?: number
  currentCostume?: number
  getCostumes?(): { name: string }[]
  sprite?: unknown
}
type BlockUtility = { target: Target }
type Primitive = (args: Record<string, unknown>, utility: BlockUtility) => unknown
type CourseVm = {
  loadProject(bytes: ArrayBuffer): Promise<void>
  attachStorage(storage: unknown): void
  greenFlag(): void
  stopAll(): void
  quit?(): void
  runtime: {
    currentStepTime: number
    targets: Target[]
    threads: unknown[]
    _primitives: Record<string, Primitive>
    _step(): void
    startHats(opcode: string, fields: Record<string, string> | null, target: Target): void
  }
}

export type ParkFriendsObservation = {
  /** The line each sprite actually said when its own click script ran. */
  catLine: string | null
  birdLine: string | null
  /** Bird position after the green-flag run (null when the run did not report it). */
  birdPosition: { x: number; y: number } | null
  /** Scratch's stage has no x/y position; a true value means the project is malformed. */
  stageHasPosition: boolean
  /** Motion opcodes found in the stage's blocks (should always be empty in Scratch). */
  stageMotionOpcodes: string[]
  /** A script was still running when the frame cap was reached. */
  reachedFrameCap: boolean
}

function waitForTick() {
  return new Promise<void>(resolve => setTimeout(resolve, 12))
}

async function runFrames(vm: CourseVm, maxFrames: number) {
  for (let frame = 0; frame < maxFrames && vm.runtime.threads.length > 0; frame++) {
    vm.runtime._step()
    if (vm.runtime.threads.length > 0) await waitForTick()
  }
  return vm.runtime.threads.length > 0
}

/** Independently checks the archive the GUI exported on a fresh Scratch VM. */
export async function observeParkFriends(archive: ArrayBuffer): Promise<ParkFriendsObservation> {
  // The runtime target always exposes numeric x/y, so "the stage cannot move" is
  // read from the archive itself: a stage with no position and no motion blocks.
  const zip = await JSZip.loadAsync(archive.slice(0))
  const projectFile = zip.file('project.json')
  if (!projectFile) throw new Error('作品里没有 project.json，无法检验这一课。')
  const project = JSON.parse(await projectFile.async('string')) as {
    targets?: { isStage?: boolean; x?: unknown; y?: unknown; blocks?: Record<string, { opcode?: string } | undefined> }[]
  }
  const serializedStage = project.targets?.find(target => target.isStage)
  const stageHasPosition = !!serializedStage && ('x' in serializedStage || 'y' in serializedStage)
  const archiveMotionOpcodes = Object.values(serializedStage?.blocks ?? {})
    .map(block => String(block?.opcode ?? ''))
    .filter(opcode => opcode.startsWith('motion_'))

  const { VirtualMachine, ScratchStorage } = await loadVmEngine()
  const vm: CourseVm = new VirtualMachine()
  const said = new Map<string, string>()

  try {
    vm.attachStorage(new ScratchStorage())
    await vm.loadProject(archive.slice(0))
    const stage = vm.runtime.targets.find(target => target.isStage)
    const cat = vm.runtime.targets.find(target => target.getName() === '小橘猫')
    const bird = vm.runtime.targets.find(target => target.getName() === '小鸟')
    if (!stage || !cat || !bird) throw new Error('请保留舞台、小橘猫和小鸟，才能检验这一课。')

    for (const opcode of ['looks_say', 'looks_sayforsecs']) {
      const original = vm.runtime._primitives[opcode]
      vm.runtime._primitives[opcode] = (args, utility) => {
        said.set(utility.target.getName(), String(args.MESSAGE ?? ''))
        return original(args, utility)
      }
    }

    vm.runtime.currentStepTime = 1000 / 30
    vm.greenFlag()
    const reachedFrameCap = await runFrames(vm, 40)
    const birdPosition = typeof bird.x === 'number' && typeof bird.y === 'number'
      ? { x: bird.x, y: bird.y }
      : null
    vm.stopAll()
    said.clear()

    vm.runtime.startHats('event_whenthisspriteclicked', null, cat)
    await runFrames(vm, 20)
    const catLine = said.get('小橘猫') ?? null
    vm.stopAll()
    said.clear()

    vm.runtime.startHats('event_whenthisspriteclicked', null, bird)
    await runFrames(vm, 20)
    const birdLine = said.get('小鸟') ?? null

    const stageMotionOpcodes = Object.values(stage.blocks?._blocks ?? {})
      .map(block => String(block?.opcode ?? ''))
      .filter(opcode => opcode.startsWith('motion_'))

    return {
      catLine,
      birdLine,
      birdPosition,
      stageHasPosition,
      stageMotionOpcodes: stageMotionOpcodes.length > 0 ? stageMotionOpcodes : archiveMotionOpcodes,
      reachedFrameCap,
    }
  } finally {
    vm.stopAll()
    vm.quit?.()
  }
}
