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
  let triggered = false
  return (dt: number, bpm: number, at: number, drop: number, hats: number, build: number, hand?: ManualDrop) => {
    const delta = dt * (bpm || 174) / 60
    const step = bpm && Math.abs(at - grid - delta) < Math.min(.08, delta * .6) ? at - grid : delta
    grid = bpm ? at : NaN
    age += step
    if (hand?.reset) triggered = false
    const soar = drop > .25 && !high && age >= 12
    if (age >= 24 || soar) {
      triggered = soar
      launch = Math.max(build, smooth((age - 17) / 7))
      age = age >= 24 ? age % 24 : 0
    }
    const fold = Math.max(build, smooth((age - 17) / 7), launch * (1 - smooth(age / 2.6)))
    high = drop > .25
    if (hand && triggered && age < landing) hand.busy = true
    beat = (beat + step) % 24
    wind = (wind + dt * (.62 + 2.7 * hats)) % (2 * Math.PI)
    return { beat, age, wind, fold }
  }
}
