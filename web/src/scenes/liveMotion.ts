import { smooth } from './flight'
import { visibleReturn, type MusicFrame } from './musicTail'
import { maskTail } from './stageMask'

// A session control. Only the presented branch can offer a selector to the operator.
export const motion = {
  rate: 1,
  drawing: undefined as Pattern | undefined,
  active: undefined as Pattern | undefined,
  pinned: undefined as Pattern | undefined,
  present(a: Pattern | undefined, b: Pattern | undefined, incoming: boolean) {
    if (this.pinned !== a && this.pinned !== b) this.pinned = undefined
    this.active = incoming ? b : a
  },
  toggle() {
    this.pinned = this.active === this.pinned ? undefined : this.active
  },
}

// Add only the change from authored speed. At 1× the source phase stays exact.
// Reacquisition, a seek or a new CUE is not a burst of elapsed beats.
export function beatClock() {
  let last = NaN, offset = 0
  return (beat: number, speed: number) => {
    const d = beat - last
    last = beat
    if (Number.isFinite(d) && (speed !== 1 || offset)) {
      offset += (d >= -.5 && d <= 1 ? d * speed : 0) - d
    }
    return beat + offset
  }
}

// Only the gated surge can start the bolt. Keep the shader's light pulse independent.
export function splitVoltageMotion() {
  const sustain = maskTail(), returning = visibleReturn()
  let high = false, strength = 0
  return (surge: number, bpm: number, music?: MusicFrame) => {
    const { held } = sustain(music, bpm, surge >= .5 && !high)
    high = surge >= .5
    if (!music) return strength = 0
    const beats = music.dt * Math.min(240, Math.max(60, bpm || 150)) / 60
    strength = held ? 1 : Math.max(0, strength - beats / 2)
    returning(music.manualDrop, strength > 0)
    return smooth(strength)
  }
}

export class Pattern {
  readonly label: string
  voltage?: ReturnType<typeof splitVoltageMotion>
  constructor(label: string) { this.label = label }
  private readonly advance = beatClock()
  time = 0
  beat = 0
  readonly aperture = new Float32Array(4)

  step(dt: number, beat: number, duration: number, tile = false) {
    if (!tile) motion.drawing = this
    const held = motion.pinned === this
    const next = this.advance(beat, held ? 0 : 1 / duration)
    if (!held) {
      this.time += dt / duration
      this.beat = next
    }
    return !held
  }
}
