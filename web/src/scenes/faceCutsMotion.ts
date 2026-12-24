import { firstLightBind, smooth } from './flight'

const { buoyancy, swell, flutter, fold, soar } = firstLightBind
export const faceCutsBind = {
  cut: { ...swell, attack: 0, release: .12 }, reply: { ...flutter, attack: 0, release: .12 },
  build: fold, drop: soar, bass: { ...buoyancy, attack: .014, release: .16 },
}

// Four interleaved groups keep their framing until their next edit. Only the two
// flash-gated drum inputs can trip the shutters. Leave a rest after each four.
export function faceCutsMotion() {
  let time = 0, age = 20, armed = 0, high = false, drum = false, edits = 0, rest = 0
  let source: number | undefined, fresh = false
  const groups = Array.from({ length: 4 }, () => ({ at: -10, take: 0 }))
  return (dt: number, bpm: number, cut: number, reply: number, build: number, drop: number, bass: number,
    face?: { on: number, want: boolean, last?: number }, generation?: number) => {
    dt = Math.max(0, Math.min(.08, dt))
    const beat = 60 / Math.min(200, Math.max(100, bpm || 150))
    time += dt
    // A new camera source: read no face until its first lock, so the light and the portraits stay. `want` tells that
    // lock from the old source's, whose `on` the light gate can hold at 1 for another .55 s.
    if (source !== undefined && generation !== source) fresh = true
    source = generation
    if (face?.want && face.on === 1) fresh = false
    if (fresh) face = undefined
    // Never start a portrait without a lock. A lost face closes a running join
    // with the points ramp, then cancels it so a return cannot reopen it halfway.
    age = face?.on === 0 ? 20 : age + dt
    // As in Mantis, catch a bass return after a quiet build even without a detected drop.
    armed = build > .025 && bass < .32 ? 2 : Math.max(0, armed - dt)
    const hit = drop > .25 || (armed > 0 && bass > .84)
    if (hit) armed = 0
    const accent = cut >= .5 || reply >= .5
    const edit = accent && !drum && time >= rest && age > 1.85
    const ready = !face || (face.want && face.on === 1)
    const trigger = !ready ? '' : hit && !high && age > 3 ? drop > .25 ? 'drop' : 'bass return' : edit && edits >= 24 ? 'phrase' : ''
    high = hit
    drum = accent
    if (trigger) {
      age = edits = 0
    } else if (edit) {
      const group = groups[edits++ % 4]
      group.at = time
      group.take = (group.take + (reply >= .5 ? 3 : 1)) % 4
      rest = time + (edits % 4 ? .65 : 1.85) * beat
    }
    // Move into a single portrait, hold it still, then separate the pieces again.
    const join = smooth(age / .52) * (1 - smooth((age - 1.06) / .72)) * (face?.on ?? 1)
    // On the second edit of each four, two windows briefly slide over their neighbours.
    const t = time - groups[1].at
    const overlap = smooth(t / .09) * (1 - smooth((t - .21) / .23))
    // Dark without a lock. It moves with `on`, whose ramps the light gate starts, or steps up on a new source's first
    // frame, together with the picture.
    const light = face ? .08 + .92 * (face.last === -Infinity ? 0 : face.on) : 1
    return { groups, time, trigger, join, overlap, light }
  }
}
