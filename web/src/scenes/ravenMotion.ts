import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function ravenMotion() {
  const spread = alterTurn()
  let last = NaN, audio = NaN, stalled = 0, armed = false
  let time = 0, wing = 0, wind = 0, bass = 0, sub = 0, hats = 0
  let previous = 0, impulse = 1, surge = 3, open = 0
  return (now: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const elapsed = now - last, sound = music.now - audio
    const reset = !Number.isFinite(last) || elapsed < 0 || elapsed > .5 || sound < 0 || sound > .5
    last = now
    audio = music.now
    if (reset) {
      armed = false
      previous = bass = sub = hats = open = 0
      impulse = surge = 3
    }
    stalled = sound === 0 ? stalled + music.dt : 0
    const live = !reset && !music.silent && stalled < .06
    const dt = reset ? 0 : elapsed
    const step = dt * +v.rate
    if (+v.drop <= .15) armed = true
    const drop = armed || music.manualDrop?.action === 'start' ? +v.drop : 0
    const uOpen = spread(now, bpm, drop, +v.rate, +v.hold, +v.reveal, music, 1.25)
    surge = open < .33 && uOpen >= .33 ? 0 : surge + step
    open = uOpen

    const kick = live ? +v.kick : 0
    impulse = kick > .38 && kick - previous > .14 ? 0 : impulse + step
    previous = kick
    const low = live ? +v.bass : 0
    bass += (low - bass) * (1 - Math.exp(-dt * (low > bass ? 11 : 4)))
    sub += ((live ? .58 * +v.sub + .42 * +v.subBody : 0) - sub) * (1 - Math.exp(-dt * 8))
    hats = Math.max(hats * Math.exp(-dt * 11), live ? +v.hats : 0)
    const recoil = Math.exp(-10 * impulse) * Math.cos(24 * impulse)
    // Integrate the stroke and wake. A tempo change never repositions a wing mid-flight.
    const beats = Math.min(240, Math.max(60, bpm || 150)) / 60
    wing += step * (1.05 + beats * (.63 + .52 * bass) + .8 * uOpen)
    wind += step * (.34 + .39 * bass + .85 * uOpen + .23 * hats + 1.5 * Math.exp(-3 * surge))
    time += step
    return {
      uOpen, uTime: time, uWing: wing, uWind: wind, uHats: hats, uBass: bass, uSub: sub,
      uRecoil: recoil, uSurge: Math.min(3, surge), uStroke: +v.stroke,
    }
  }
}
