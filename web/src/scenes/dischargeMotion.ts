import type { FrameInput, ManualDrop } from '../frame'
import { smooth } from './flight'
import { visibleReturn } from './musicTail'
import { tensionMotion } from './tensionMotion'

export interface Stroke {
  seed: number
  kind: 'leader' | 'drop' | 'kick' | 'snare'
  bass: number
  hats: number
  bend: number
}

// The shared turn announces admission on the hit, before its eased pose
// moves. Strike immediately and let that turn take over the sustain.
export function dischargeMotion() {
  const move = tensionMotion(), returning = visibleReturn()
  let last = NaN, audio = NaN, busy = false, charge = 0
  let clock = NaN, struck = -Infinity, span = 1, next = 0, due = 0, seed = 83539, previous = 0
  let stroke: Stroke | undefined
  return (...args: [...Parameters<typeof move>, budget?: FrameInput['flashBudget']]) => {
    const [time, bpm, music, v, step, budget] = args
    const hand: ManualDrop = music.manualDrop ?? { action: undefined, owned: false, active: false, reversible: false }
    const pose = move(time, bpm, { ...music, manualDrop: hand }, v, step)
    const field = time - last, sound = music.now - audio
    last = time
    audio = music.now
    const reset = hand.reset || field < 0 || field > .5 || sound < 0 || sound > .5
    const launch = !reset && +v.drop >= .5 && hand.busy && (!busy || (hand.action === 'start' && hand.active))
    if (reset) {
      charge = 0
    } else if (launch) {
      charge = 1
    } else if (charge > 0) {
      const beats = field * Math.min(240, Math.max(60, bpm || 150)) * +v.rate / 60
      charge = Math.max(0, charge - beats / 2.5)
    }
    busy = !!hand.busy
    // An immediate release can precede even the first step of the shared
    // attack. Keep ownership until the visible return stroke also dies out.
    pose.uOpen = Math.max(pose.uOpen, smooth(charge))
    returning(hand, pose.uOpen > +v.reveal)

    // The drop binding already paid for the first stroke. Every other
    // attack uses the unscaled stage clock and competes for a shared slot.
    const now = budget?.time ?? time
    if (reset || !Number.isFinite(clock) || now < clock || now - clock > .5) {
      stroke = undefined
      next = due = now + .12
    }
    clock = now
    const snare = pose.uSnares.includes(0)
    const drum = snare || pose.uWave[0] === 0
    const held = pose.uOpen >= .999 && pose.uOpen >= previous
    previous = pose.uOpen
    const idle = !hand.busy && +v.drop < .15
    const timed = !hand.action && (idle || held) && (now >= due || (now >= next && drum))
    if (launch || (timed && budget && Number.isFinite(now))) {
      seed = seed * 16807 % 2147483647
      const r = seed / 2147483647
      const beat = 60 / Math.min(200, Math.max(110, bpm || 150))
      // Leave a slot for D. A refused onset also consumes this opportunity.
      next = now + (held ? .508 + .105*r : 1.04 + .18*r)
      due = Math.max(next + .1, now + beat * (held ? (r < .68 ? 2 : 3) : (r < .46 ? 4 : 5)))
      if (launch || budget?.admit()) {
        const kind = launch ? 'drop' : !held ? 'leader' : snare || (!drum && r < .4) ? 'snare' : 'kick'
        stroke = { seed, kind, bass: pose.uBass, hats: pose.uHats, bend: .68 + .32 * +v.intensity }
        struck = now
        span = launch ? .37 : (held ? .255 : .212) + .079*r
      }
    }
    const age = (now - struck) / span
    if (age >= 1 || !(age >= 0)) stroke = undefined
    const impact = stroke ? (1 - smooth(age)) / (1 + 2.6*age*age) : 0
    return { ...pose, stroke, impact }
  }
}
