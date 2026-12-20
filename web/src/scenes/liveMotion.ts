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

export class Pattern {
  readonly label: string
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
