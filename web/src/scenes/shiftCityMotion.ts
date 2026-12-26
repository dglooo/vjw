import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function shiftCityMotion() {
  const plunge = alterTurn()
  let armed = false, kicking = false, previous = NaN, audio = NaN
  let travel = 0, clock = 0, dust = 0, kickAge = 2
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const skip = time < previous || time - previous > .5 || music.now < audio || music.now - audio > .5
    const dt = !skip && Number.isFinite(previous) ? (time - previous) * +v.rate : 0
    previous = time
    audio = music.now
    // An already high drop on entry or at the new playhead isn't a cue.
    if (skip) armed = false
    if (+v.drop <= .15 || music.manualDrop?.action === 'start') armed = true
    const open = plunge(time, bpm, armed ? +v.drop : 0, +v.rate, +v.hold, +v.reveal, music, .62)
    if (skip || music.silent) kickAge = 2
    else if (!kicking && +v.kick >= .5) kickAge = 0
    else kickAge = Math.min(2, kickAge + dt)
    kicking = +v.kick >= .5 || (kicking && +v.kick > .15)

    const bass = music.silent || skip ? 0 : +v.bass
    const pressure = Math.min(1, +v.pressure * (.34 * open + .71 * bass))
    travel += dt * (.028 + .017 * bass + open * (11.8 + 4.2 * bass))
    clock += dt
    dust += dt * (.53 + 3 * +v.hats)
    return {
      uOpen: open, uTravel: travel, uClock: clock, uKickAge: kickAge,
      uPressure: pressure, uDust: dust,
      uEye: 1.64 * Math.sin(.087 * travel) + .62 * Math.sin(.187 * travel) + .12 * Math.sin(.29 * clock),
    }
  }
}
