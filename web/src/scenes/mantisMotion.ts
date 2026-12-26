import type { ManualDrop } from '../frame'
import { firstLightBind, smooth } from './flight'

const { buoyancy, swell, flutter, spray, fold, soar } = firstLightBind
export const mantisBind = {
  growl: { ...buoyancy, attack: .012, release: .17 }, kick: swell, snare: flutter,
  hats: spray, build: fold, drop: soar,
}

// A returning bass can beat the phrase detector. Latch the stroke through floor contact,
// and let the two forelegs take turns on ordinary drum accents between drops.
export function ambush() {
  let armed = 0, tension = 0
  let age = 4, side = -1, high = false, drum = false, time = 0, wind = 0
  let strike = false, manual = false, closing = false, elapsed = 4
  return (dt: number, bpm: number, build: number, bass: number, kick: number, snare: number, hats: number, drop: number, hand?: ManualDrop) => {
    if (hand) hand.reversible = true
    if (hand?.reset) {
      if (strike) age = 4
      strike = manual = closing = false
      armed = 0
    }
    const step = dt * Math.max(100, Math.min(200, bpm || 174)) / 60
    time += step
    wind += dt * (3 + 10 * hats)
    const start = hand?.action === 'start' && !hand.reset && drop > .25 && (!strike || closing || age >= 3.7)
    const controlled = manual || closing
    // Only the limb clock reverses. Tension unloads once and impact sparks expire in flight.
    if (controlled) elapsed += step
    if (manual && hand?.owned && hand.action === 'release') {
      manual = false
      closing = true
    } else if (closing && start) {
      manual = true
      closing = false
    } else if (manual) age += Math.max(-step, Math.min(step, 1.6 - age))
    else if (closing && age < 1.6) age -= step
    else age += step
    if (closing && (age <= 0 || age >= 3.7)) {
      closing = strike = false
      age = 4
    }
    // A drum fill may arrive while the build is still rising and before the bass.
    armed = !controlled && build > .025 && bass < .32 ? 2 : Math.max(0, armed - dt)
    const rising = drop > .25 || (armed > 0 && bass > .84)
    if (rising) armed = 0
    const accent = snare > .34 || kick > .48
    const free = armed === 0 && build < .12
    let trigger = ''
    if (!controlled && !hand?.reset && (start || (!hand?.action && rising && !high && age > 2.5))) trigger = drop > .25 ? 'drop' : 'bass return'
    else if (age >= 7 && free && accent && !drum) trigger = snare > .34 ? 'snare' : 'kick'
    else if (age >= 10 && free) trigger = 'patrol'
    high = rising
    drum = accent
    if (trigger) {
      strike = trigger === 'drop' || trigger === 'bass return'
      manual = start
      elapsed = 0
      tension = Math.max(build, smooth((age - 4.7) / 2.8))
      age = 0
      side = -side
    }
    const stroke = manual || closing ? elapsed : age
    const load = Math.max(tension * (1 - smooth(stroke / .86)), build, smooth((age - 4.7) / 2.8))
    const swing = smooth(age) * (1 - smooth((age - 1.6) / 1.7))
    const sweep = smooth((age - .6) / 1.02)
    const lean = smooth(age / .78) * (1 - smooth((age - 1) / 2.7))
    if (hand && manual) hand.active = true
    if (hand && strike && (age === 0 || lean > 0)) hand.busy = true
    return { age: closing && age < 1 && elapsed >= 1 ? 4 : stroke, time, side, wind, trigger, load, swing, sweep, lean, bass, kick, snare }
  }
}
export type Pose = ReturnType<ReturnType<typeof ambush>>
