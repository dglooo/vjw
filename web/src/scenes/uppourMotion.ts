import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function uppourMotion() {
  const invert = alterTurn()
  let visual = NaN, audio = NaN, armed = false, previous = 0, stalled = 0
  let clock = 0, fall = 0, drift = 0, spray = 0, wind = 0, kick = 0, age = 2
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const elapsed = time - visual
    const seek = elapsed < 0 || elapsed > .5 || music.now < audio || music.now - audio > .5
    stalled = music.now === audio ? stalled + music.dt : 0
    visual = time
    audio = music.now
    const dt = seek || !Number.isFinite(elapsed) ? 0 : elapsed * +v.rate
    if (seek) armed = false
    if (+v.drop <= .15 || music.manualDrop?.action === 'start') armed = true
    const open = invert(time, bpm, armed ? +v.drop : 0, +v.rate, +v.hold, +v.reveal, music, .94)

    const live = !seek && !music.silent && stalled < .06
    const strength = live ? +v.intensity : 0
    const low = .47 * +v.bass + .33 * +v.subBody + .2 * +v.sub
    wind += (low * strength - wind) * (1 - Math.exp(-dt * 7))
    if (!live) age = 2
    else if (+v.kick > .42 && +v.kick - previous > .16) {
      age = 0
      kick = +v.kick
    } else age = Math.min(2, age + dt)
    previous = live ? +v.kick : 0

    // Integrate velocity. Reversing gravity or changing speed mid-flight
    // leaves every airborne streak where it was at the control edge.
    clock += dt
    fall += dt * (1 - 2 * open) * (1.22 + .32 * wind + .58 * open)
    drift += dt * (.47 + .41 * wind)
    spray += dt * (1.09 + .76 * open + 1.67 * +v.hats * strength)
    return {
      uTime: clock, uOpen: open, uWind: wind, uFall: fall, uDrift: drift, uSpray: spray,
      uKick: age < .49 ? kick * strength : 0, uAge: age,
    }
  }
}
