import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function needleMotion() {
  const crest = alterTurn()
  const wakes = new Float32Array(3).fill(3)
  let last = NaN, audio = NaN, armed = false, stalled = 0
  let clock = 0, flow = 0, spin = 0, sub = 0, bass = 0, hats = 0, prevKick = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const elapsed = time - last, sound = music.now - audio
    const reset = !Number.isFinite(last) || elapsed < 0 || elapsed > .5 || sound < 0 || sound > .5
    last = time
    audio = music.now
    if (reset) {
      armed = false
      wakes.fill(3)
      sub = bass = hats = 0
    }
    stalled = sound === 0 ? stalled + music.dt : 0
    const live = !reset && !music.silent && stalled < .06
    if (+v.drop <= .15) armed = true
    const drop = armed || music.manualDrop?.action === 'start' ? +v.drop : 0
    const uOpen = crest(time, bpm, drop, +v.rate, +v.hold, +v.reveal, music, 1.32)

    const dt = reset ? 0 : elapsed
    const step = dt * +v.rate
    const kick = live ? +v.kick : 0
    for (let i = 0; i < wakes.length; i++) wakes[i] += step
    if (kick > .4 && kick - prevKick > .14) {
      wakes.copyWithin(1, 0)
      wakes[0] = 0
    }
    prevKick = kick
    const low = live ? +v.bass : 0
    bass += (low - bass) * (1 - Math.exp(-dt * (low > bass ? 10 : 3)))
    sub += ((live ? .6 * +v.sub + .4 * +v.subBody : 0) - sub) * (1 - Math.exp(-dt * 9))
    hats = Math.max(hats * Math.exp(-dt * 13), live ? +v.hats : 0)
    clock += step
    spin = (spin + step * +v.rpm * (1.26 + bass * 1.67)) % (2 * Math.PI)
    flow += step * (.89 + .85 * bass + .55 * uOpen)
    const strike = Math.exp(-wakes[0] * 12) * Math.cos(wakes[0] * 43)
    const flex = .008 * strike + (.0008 + .003 * sub) * Math.sin(31 * clock)
    return {
      uOpen, uClock: clock, uSpin: spin, uFlow: flow, uSub: sub, uBass: bass,
      uHats: hats, uWakes: wakes, uFlex: flex, uLift: +v.lift,
    }
  }
}
