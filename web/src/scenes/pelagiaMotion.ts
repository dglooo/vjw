import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function pelagiaMotion() {
  const reveal = alterTurn()
  const strokes = new Float32Array(4).fill(2)
  let last = NaN, audio = NaN, frozen = 0, armed = false, previous = 0, slot = 0
  let clock = 0, flow = 0, pressure = 0, flutter = 0, wake = 0, wave = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const dt = time - last, sound = music.now - audio
    const reset = !Number.isFinite(last) || dt < 0 || dt > .5 || sound < 0 || sound > .5
    last = time
    audio = music.now
    frozen = sound === 0 ? frozen + music.dt : 0
    const live = !reset && !music.silent && frozen < .06
    if (reset) {
      armed = false
      strokes.fill(2)
      pressure = flutter = wake = wave = 0
    }
    if (+v.drop <= .15) armed = true
    const drop = armed || music.manualDrop?.action === 'start' ? +v.drop : 0
    const uOpen = reveal(time, bpm, drop, +v.rate, +v.hold, +v.reveal, music, 1.36)
    const step = reset ? 0 : dt * +v.rate
    const kick = live ? +v.kick : 0
    // Previous contractions keep travelling through the train after the next kick.
    for (let i = 0; i < strokes.length; i++) strokes[i] += step
    if (kick > .4 && kick - previous > .14) {
      slot = (slot + 1) % strokes.length
      strokes[slot] = 0
    }
    previous = kick
    const load = live ? .58 * +v.subBody + .42 * +v.sub : 0
    pressure += (load - pressure) * (1 - Math.exp(-step * 9))
    flutter = Math.max(flutter * Math.exp(-step * 10), live ? +v.hats : 0)
    wake += (uOpen - wake) * (1 - Math.exp(-step * 3.4))
    wave = uOpen > 0 ? wave + step * (.47 + .09 * pressure) : 0
    clock += step
    flow += step * (.72 + .66 * uOpen + (live ? .85 * +v.bass : 0) + .34 * pressure)
    return { uOpen, uWake: wake, uWave: wave, uClock: clock, uFlow: flow,
      uPressure: pressure, uStrokes: strokes, uFlutter: flutter }
  }
}
