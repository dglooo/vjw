import type { FrameInput } from '../frame'
import type { Value } from '../fx/types'
import { frameMusic } from './musicTail'

const voice = (source: string, attack: number, release: number) =>
  ({ source, attack, release, min: 0, max: 1, amount: 1 })

export const densityBind = {
  kick: voice('kick', 0, .036), snare: voice('snare', 0, .055), hats: voice('hats', 0, .024),
  sub: voice('sub', .044, .19), subBody: voice('subBody', .08, .27),
  reese: voice('reese', .032, .19), mid: voice('mid', .042, .13),
}

export const densityInputs = Object.keys(densityBind).map(name =>
  ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 }))

export type Density = {
  kick: number; snare: number; hats: number; sub: number; reese: number; mid: number
  density: number; reset: boolean
}

// Keep each gesture fast. Only the estimate of how many voices overlap remembers the last few hits.
export function createDensity() {
  let last = NaN, still = 0, k = 0, s = 0, h = 0, density = 0
  return (f: FrameInput, v: Readonly<Record<string, Value>>): Density => {
    const { now, dt, silent } = frameMusic(f)
    const elapsed = now - last
    last = now
    const reset = elapsed < 0 || elapsed > .5
    if (reset) k = s = h = density = 0
    still = elapsed === 0 ? still + dt : 0
    const live = !reset && !silent && still < .08
    const kick = live ? +v.kick : 0, snare = live ? +v.snare : 0, hats = live ? +v.hats : 0
    const sub = live ? Math.max(+v.sub, +v.subBody) : 0
    const reese = live ? +v.reese : 0, mid = live ? +v.mid : 0
    const fade = Math.exp(-dt / .46)
    k = Math.max(kick, k * fade)
    s = Math.max(snare, s * fade)
    h = Math.max(hats, h * fade)

    // A kick can spill into both low bands. Count that common part just once plus a small residual.
    const low = Math.max(k, sub, reese)
    const voices = low + .32 * (k + sub + reese - low) + s + h + mid
    const target = Math.min(1, voices / 3.65)
    density += (target - density) * (1 - Math.exp(-dt / (target > density ? .135 : .33)))
    return { kick, snare, hats, sub, reese, mid, density, reset }
  }
}
