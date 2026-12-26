import type { Binding } from '../bind'
import type { ManualDrop } from '../frame'

const drive = (source: string, attack: number, release: number): Binding => ({ source, amount: 1, attack, release, min: 0, max: 1 })
export const firstLightBind = {
  buoyancy: drive('bass', .09, .34), swell: drive('kick', .035, .22),
  flutter: drive('snare', .045, .24), spray: drive('hats', .016, .12),
  fold: drive('build', .3, .55), soar: drive('drop', 0, .26),
}

export function smooth(x: number) {
  const u = Math.min(1, Math.max(0, x))
  return u * u * (3 - 2 * u)
}

// Keep travelling when a new downbeat estimate moves the grid. A drop can preempt the next
// scheduled climb at any point in low flight, but can't teleport us down during a climb.
export function flight(landing = 12) {
  let beat = 0, age = 12, high = false, grid = NaN, wind = 0, launch = 0
  let triggered = false, manual = false, returning = false, coast = false, stroke = 0, opening = 12
  const crest = 5.5
  return (dt: number, bpm: number, at: number, drop: number, hats: number, build: number, hand?: ManualDrop) => {
    const delta = dt * (bpm || 174) / 60
    const step = bpm && Math.abs(at - grid - delta) < Math.min(.08, delta * .6) ? at - grid : delta
    grid = bpm ? at : NaN
    if (hand) hand.reversible = true
    if (hand?.reset) {
      if (manual || (triggered && age < landing)) age = landing
      manual = triggered = returning = coast = false
      stroke = launch = 0
    }
    opening += step
    const press = hand?.action === 'start'
    if (press && drop > .25 && !hand.reset && !(triggered && age < landing)) {
      // Take a scheduled climb or a manual return from the displayed pose.
      if (!manual && age >= 12) {
        launch = Math.max(build, smooth((age - 17) / 7))
        age = opening = 0
      }
      manual = true
      returning = triggered = coast = false
    } else if (manual) {
      const before = age
      if (hand?.owned && hand.action === 'release') returning = true
      else if (returning) age += age < crest ? -step : step
      else age = age < crest ? Math.min(crest, age + step) : Math.max(crest, age - step)
      // Keep the swimmer and its spray moving forward even when height reverses.
      stroke += step - (age - before)
      if (returning && (age <= 0 || age >= landing)) {
        coast = age <= 0
        age = landing
        stroke = 0
        manual = returning = false
      }
    } else {
      age += step
      const soar = !press && !hand?.reset && drop > .25 && !high && age >= 12
      if (age >= 24 || soar) {
        coast = false
        triggered = soar
        launch = Math.max(build, smooth((age - 17) / 7))
        age = opening = age >= 24 ? age % 24 : 0
      }
    }
    // The launch fold always decays forward, including on an early reversal.
    const fold = Math.max(build, smooth((age - 17) / 7), launch * (1 - smooth(opening / 2.6)))
    high = drop > .25
    if (hand && (manual || (triggered && age < landing))) hand.busy = true
    if (hand && manual && !returning) hand.active = true
    beat = (beat + step) % 24
    wind = (wind + dt * (.62 + 2.7 * hats)) % (2 * Math.PI)
    // Beat 24 meets beat zero at the waterline. After reversing a short rise,
    // rejoin the low pass from there without replaying the landing splash.
    const shown = coast ? 24 - (24 - age) * smooth((age - landing) / (24 - landing)) : age
    return { beat, age: shown, wind, fold, manual, stroke }
  }
}
