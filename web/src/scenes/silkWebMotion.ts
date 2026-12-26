import type { Value } from '../fx/types'
import { smooth } from './flight'
import { irisCoreBind } from './irisCoreMotion'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

export const silkWebBind = { ...irisCoreBind, hats: { ...irisCoreBind.hats, attack: 0, release: 0 } }

// Each plucked anchor rings independently. Distributing successive hits around
// the web lets the other seven feet keep their grip during a fast break.
const sequence = [1, 5, 0, 6, 2, 7, 3, 4]
export function silkWebMotion() {
  const sustain = musicTail(), returning = visibleReturn()
  const ages = new Float64Array(8).fill(2)
  let previous = NaN, audio = NaN, held = false, dropped = false, age = 2, start = 0
  let position = 0, step = -1, kick = 2, shock = 2, hatLevel = 0, drum = 0, snare = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const delta = time - previous
    const skip = delta > .5 || delta < 0 || music.now < audio || music.now - audio > .5
    const dt = skip || !Number.isFinite(delta) ? 0 : delta
    if (skip) {
      ages.fill(2)
      age = shock = kick = 2
      step = -1
      position = 0
    }
    audio = music.now
    previous = time
    const drop = +v.drop
    const on = sustain({ ...music, bpm, drop, hold: +v.hold })
    const launch = on && !dropped && drop >= .5 && !skip
    dropped = drop >= .5 || dropped && drop > .15
    if (launch || on !== held) {
      start = position
      age = 0
    } else age += dt * +v.rate
    held = on
    position = on ? start + (1 - start) * smooth(age / .145) : start * (1 - smooth(age / .93))
    returning(music.manualDrop, position > +v.reveal)
    // A short elastic overshoot ends on the hunting pose. Only musicTail can
    // start its release. Manual framing never fires an impact.
    const t = Math.max(0, age - .075)
    const rebound = on && t < .8 ? Math.sin(t * 21) * Math.exp(-5.6 * t) : 0

    const live = !music.silent && !skip
    const hats = live ? +v.hats : 0, beat = live ? +v.kick : 0, crack = live ? +v.snare : 0
    kick = beat > .42 && beat - drum > .14 ? 0 : kick + dt
    shock = crack > .4 && crack - snare > .14 ? 0 : shock + dt
    for (let i = 0; i < 8; i++) ages[i] += dt
    if (hats > .31 && hats - hatLevel > .13) {
      step = (step + 1) % 8
      ages[sequence[step]] = 0
    }
    hatLevel = hats
    drum = beat
    snare = crack
    return {
      time, uOpen: Math.max(position, +v.reveal), uLeap: rebound, uHat: sequence[step] ?? -1,
      uPluck: ages.map(a => a < .55 ? Math.sin(.72 + a * 39) * Math.exp(-10 * a) * +v.legs : 0),
      uKick: kick < .48 ? Math.sin(.74 + kick * 30) * Math.exp(-8.1 * kick) : 0,
      uBass: live ? +v.bass : 0, uShock: Math.min(shock, 2),
    }
  }
}

export type SpiderPose = ReturnType<ReturnType<typeof silkWebMotion>>
