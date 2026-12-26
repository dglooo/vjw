import type { ManualDrop } from '../frame'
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
  let manual = false, closing = false
  const groups = Array.from({ length: 4 }, () => ({ at: -10, take: 0 }))
  return (dt: number, bpm: number, cut: number, reply: number, build: number, drop: number, bass: number,
    face?: { on: number, want: boolean, last?: number }, generation?: number, hand?: ManualDrop) => {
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
    if (hand) hand.reversible = true
    const ready = !face || (face.want && face.on === 1)
    const start = ready && hand?.action === 'start' && !hand.reset && drop > .25
    if (hand?.reset || face?.on === 0) {
      age = 20
      manual = closing = false
    } else if (manual && hand?.owned && hand.action === 'release') {
      // The two smooth curves are symmetric. Preserve the last displayed join on reversal.
      age = 1.06 + .72 * (1 - Math.min(1, age / .52))
      manual = false
      closing = true
    } else if (closing && start) {
      age = .52 * (1 - (age - 1.06) / .72)
      manual = true
      closing = false
    } else age = manual ? Math.min(1.06, age + dt) : age + dt
    if (age >= 1.78) closing = false
    // As in Mantis, catch a bass return after a quiet build even without a detected drop.
    armed = manual || closing || hand?.reset ? 0 : build > .025 && bass < .32 ? 2 : Math.max(0, armed - dt)
    const hit = drop > .25 || (armed > 0 && bass > .84)
    if (hit) armed = 0
    const accent = cut >= .5 || reply >= .5
    const edit = accent && !drum && time >= rest && age > 1.85
    const launch = (start && age >= 1.78) || (hit && !high && age > 3)
    const trigger = !ready || hand?.reset ? '' : launch ? drop > .25 ? 'drop' : 'bass return' : edit && edits >= 24 ? 'phrase' : ''
    high = hit
    drum = accent
    if (trigger) {
      age = edits = 0
      manual = start
    } else if (edit) {
      const group = groups[edits++ % 4]
      group.at = time
      group.take = (group.take + (reply >= .5 ? 3 : 1)) % 4
      rest = time + (edits % 4 ? .65 : 1.85) * beat
    }
    // Move into a single portrait, hold it still, then separate the pieces again.
    const join = smooth(age / .52) * (1 - smooth((age - 1.06) / .72)) * (face?.on ?? 1)
    if (hand && age < 1.78) hand.busy = true
    if (hand && manual) hand.active = true
    // On the second edit of each four, two windows briefly slide over their neighbours.
    const t = time - groups[1].at
    const overlap = smooth(t / .09) * (1 - smooth((t - .21) / .23))
    // Dark without a lock. It moves with `on`, whose ramps the light gate starts, or steps up on a new source's first
    // frame, together with the picture.
    const light = face ? .08 + .92 * (face.last === -Infinity ? 0 : face.on) : 1
    return { groups, time, trigger, join, overlap, light }
  }
}
