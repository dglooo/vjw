import type { Sources } from '../bind'
import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

const bands = [28, 22, 19, 15, 10, 7, 4, 2, 6, 12, 17, 24, 30]

export function mercuryMotion() {
  const crown = alterTurn()
  const pins = new Float32Array(bands.length * 4)
  const strikes = new Float32Array(3).fill(2)
  const flights = new Float32Array(5).fill(2)
  let last = NaN, audio = NaN, stalled = 0, armed = false
  let clock = 0, flow = 0, sub = 0, bass = 0, kick = 0, high = 0, bank = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>, s?: Readonly<Sources>) => {
    const elapsed = time - last, sound = music.now - audio
    const reset = !Number.isFinite(last) || elapsed < 0 || elapsed > .5 || sound < 0 || sound > .5 || music.manualDrop?.reset
    last = time
    audio = music.now
    if (reset) {
      armed = false
      strikes.fill(2)
      flights.fill(2)
      pins.fill(0)
      sub = bass = kick = high = bank = 0
    }
    stalled = sound === 0 ? stalled + music.dt : 0
    const live = !reset && !music.silent && stalled < .06
    if (+v.drop <= .15) armed = true
    const drop = armed || music.manualDrop?.action === 'start' ? +v.drop : 0
    const uOpen = crown(time, bpm, drop, +v.rate, +v.hold, +v.reveal, music, .83)
    const dt = reset ? 0 : elapsed, step = dt * +v.rate
    sub += ((live ? .59 * +v.sub + .41 * +v.subBody : 0) - sub) * (1 - Math.exp(-12 * dt))
    bass += ((live ? +v.bass : 0) - bass) * (1 - Math.exp(-6 * dt))
    clock += step
    flow += step * (.72 + 1.23 * bass + .94 * uOpen)

    // Keep the preceding pressure front alive as a second drum arrives.
    for (let i = 0; i < strikes.length; i++) strikes[i] += step
    for (let i = 0; i < flights.length; i++) flights[i] += step
    const drum = live ? +v.kick : 0
    const air = live ? Math.max(+v.hats, +v.snare) : 0
    if (drum > .4 && drum - kick > .14) {
      strikes.copyWithin(1, 0)
      strikes[0] = 0
    }
    if (air > .35 && air - high > .12) {
      bank = (bank + 1) % flights.length
      flights[bank] = 0
    }
    kick = drum
    high = air
    for (let i = 0; i < bands.length; i++) {
      let stroke = 0
      for (const age of strikes) {
        const t = age - .042 * Math.abs(i - 7)
        if (t > 0 && t < .45) stroke += Math.sin(22 * t) * Math.exp(-8.4 * t)
      }
      const band = live ? s?.['band' + bands[i]] ?? 0 : 0
      const j = 4 * i
      pins[j] = stroke
      pins[j + 1] += (band - pins[j + 1]) * (1 - Math.exp(-14 * dt))
      const t = Math.min(1, flights[i % flights.length] / .51)
      pins[j + 2] = 4 * t * (1 - t)
      pins[j + 3] = t
    }
    return { uOpen, uClock: clock, uFlow: flow, uSub: sub, uBass: bass, uPins: pins }
  }
}
