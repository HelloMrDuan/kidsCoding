export const FRAME_MS = 1000 / 30

/** Time for an isolated judge VM, including its asynchronous block effects. */
export class CourseClock {
  private frame = 0
  private readonly timers = new Set<{ at: number; finish: () => void }>()

  get now() {
    return Math.round(this.frame * FRAME_MS)
  }

  wait(ms: number, onEnd?: () => void) {
    let finish!: () => void
    const promise = new Promise<void>(resolve => {
      const timer = {
        at: this.now + Math.max(0, ms),
        finish: () => {
          if (!this.timers.delete(timer)) return
          onEnd?.()
          resolve()
        },
      }
      finish = timer.finish
      this.timers.add(timer)
    })
    return { promise, finish }
  }

  advance() {
    this.frame++
    let resolved = false
    for (const timer of this.timers) {
      if (timer.at > this.now) continue
      timer.finish()
      resolved = true
    }
    return resolved
  }

  clear() {
    this.timers.clear()
  }
}

export type CourseSound = {
  name: string
  soundId?: string
  asset?: { data: Uint8Array }
}

type SoundTarget = {
  soundEffects?: { pitch?: number }
}

function wavDuration(data: Uint8Array): number | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  if (view.byteLength < 12 || view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57415645) return null
  let bytesPerSecond = 0
  let sampleBytes = 0
  for (let offset = 12; offset + 8 <= view.byteLength;) {
    const name = view.getUint32(offset)
    const length = view.getUint32(offset + 4, true)
    const start = offset + 8
    if (start + length > view.byteLength) return null
    if (name === 0x666d7420 && length >= 16) { // fmt
      const encoding = view.getUint16(start, true)
      if (encoding !== 1 && encoding !== 3) return null
      bytesPerSecond = view.getUint32(start + 8, true)
    }
    if (name === 0x64617461) sampleBytes = length // data
    offset = start + length + (length % 2)
  }
  return sampleBytes > 0 && bytesPerSecond > 0 ? 1000 * sampleBytes / bytesPerSecond : null
}

export function createSoundBankFactory<Target extends SoundTarget>(
  clock: CourseClock,
  onStart: (target: Target, name: string) => void,
) {
  let decoder: OfflineAudioContext | undefined
  const durations = new Map<Uint8Array, Promise<number | null>>()

  async function decode(data: Uint8Array) {
    const wav = wavDuration(data)
    if (wav !== null) return wav
    if (typeof OfflineAudioContext === 'undefined') return null
    try {
      decoder ??= new OfflineAudioContext(1, 1, 44100)
      const audio = await decoder.decodeAudioData(new Uint8Array(data).buffer)
      return audio.duration * 1000
    } catch {
      return null
    }
  }

  return async function createSoundBank(sounds: CourseSound[]) {
    const entries = await Promise.all(sounds.map(async (sound, index) => {
      const id = String(index)
      sound.soundId = id
      const data = sound.asset?.data
      if (!data) return [id, { name: sound.name, duration: null }] as const
      let duration = durations.get(data)
      if (!duration) {
        duration = decode(data)
        durations.set(data, duration)
      }
      return [id, { name: sound.name, duration: await duration }] as const
    }))
    const clips = new Map(entries)
    const playing = new Map<string, { target: Target; finish: () => void }>()
    return {
      // The native VM sound primitives select the clip and decide whether the
      // script waits. This bank advances playback on the judge VM's clock.
      playSound(target: Target, id: string) {
        const clip = clips.get(id)
        if (clip?.duration == null) return Promise.resolve()
        playing.get(id)?.finish()
        onStart(target, clip.name)
        const speed = 2 ** ((target.soundEffects?.pitch ?? 0) / 120)
        const timer = clock.wait(clip.duration / speed, () => playing.delete(id))
        playing.set(id, { target, finish: timer.finish })
        return timer.promise
      },
      stop(target: Target, id: string) {
        const player = playing.get(id)
        if (player?.target === target) player.finish()
      },
      stopAllSounds(target: Target) {
        for (const player of playing.values()) {
          if (player.target === target) player.finish()
        }
      },
      setEffects() {
        // Scratch stores pitch on the target. Pan and volume do not affect durations.
      },
    }
  }
}
