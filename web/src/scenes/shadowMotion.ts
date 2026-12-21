import { AREA_MAX, type MaskStats } from '../camera/smooth'

// Keep the projector crop with each delayed matte. Slot numbers index GPU-only
// R8 images, never the camera picture. At 30 Hz this covers a 400 ms delay.
export function shadowTrace() {
  const frames: { time: number, xf: number[], slot: number }[] = []
  let previous: MaskStats | undefined, source = -1, last = -Infinity
  let centre = 0, height = 0
  return (time: number, s: MaskStats, aspect: number, generation: number, delay: number) => {
    const h = s.box[3] - s.box[1]
    const valid = aspect && h >= .16 && s.area >= .01 && s.area <= AREA_MAX
    const dt = time - last
    last = time
    if (!valid || dt < 0 || dt > .5 || source !== generation) {
      frames.length = 0
      previous = undefined
      height = 0
      source = generation
    }
    if (!valid) return null

    // Signed aspect mirrors about the performer's centre. The bottom is exact,
    // even while the steadier horizontal framing catches up to a quick step.
    const k = height ? 1 - Math.exp(-dt / .16) : 1
    centre += k * (s.cx - centre)
    height += k * (h - height)
    const xf = [height / aspect, -height, centre, s.box[3]]
    let write: number | undefined
    const latest = frames.at(-1)
    if (!latest || (previous !== s && time - latest.time >= 1 / 30 - .001)) {
      previous = s
      write = frames.length < 14 ? frames.length : frames.shift()!.slot
      frames.push({ time, xf, slot: write })
    }
    const echo = frames.findLast(frame => frame.time <= time - delay) ?? frames[0]
    return { xf, write, echo }
  }
}
