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

interface Wave extends Stroke { start: number; span: number }

function emission(wave: Wave | undefined, now: number) {
  if (!wave) return 0
  const age = (now - wave.start) / wave.span
  if (!(age >= 0 && age < 1)) return 0
  // The main channels stay incandescent as the next wave arrives.
  if (wave.kind === 'leader') return .49 * (1 - smooth(age)) / (1 + 2.6*age*age)
  return (1 - smooth(age)) / (1 + .24*age*age)
}

// The shared turn announces admission on the hit, before its eased pose
// moves. Strike immediately and let that turn take over the sustain.
export function dischargeMotion() {
  const move = tensionMotion(), returning = visibleReturn()
  let last = NaN, audio = NaN, busy = false, charge = 0
  let clock = NaN, cut = Infinity, next = 0, due = 0, seed = 83539, previous = 0
  let stroke: Wave | undefined, tail: Wave | undefined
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
      tail = stroke = undefined
      next = due = now + .12
    }
    clock = now
    const snare = pose.uSnares.includes(0)
    const drum = snare || pose.uWave[0] === 0
    if (hand.action === 'release') cut = now
    const held = hand.active || (pose.uOpen >= .999 && pose.uOpen >= previous)
    previous = pose.uOpen
    const idle = !hand.busy && +v.drop < .15
    const timed = !hand.action && (idle || held) && (now >= due || (now >= next && drum))
    if (launch || (timed && budget && Number.isFinite(now))) {
      seed = seed * 16807 % 2147483647
      const r = seed / 2147483647
      const beat = 60 / Math.min(200, Math.max(110, bpm || 150))
      // Leave a slot for D. A refused onset also consumes this opportunity.
      next = now + (held ? .337 : 1.22 + .19*r)
      due = held ? now + Math.min(.445, Math.max(.359, beat * (1 + .19*r)))
        : Math.max(next + .1, now + beat * (r < .46 ? 4 : 5))
      if (launch || budget?.admit()) {
        const kind = launch ? 'drop' : !held ? 'leader' : snare || (!drum && r < .4) ? 'snare' : 'kick'
        tail = held && !launch ? stroke : undefined
        cut = Infinity
        const span = launch ? .724 : held ? .665 + .041*r : .166 + .055*r
        stroke = { seed, kind, start: now, span, bass: pose.uBass, hats: pose.uHats, bend: .68 + .32 * +v.intensity }
      }
    }
    const fade = 1 - smooth((now - cut) / .24)
    const impact = emission(stroke, now) * fade
    const afterglow = emission(tail, now) * fade
    if (!impact) stroke = undefined
    if (!afterglow) tail = undefined
    return { ...pose, stroke, impact, afterglow }
  }
}
