import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function filingsMotion() {
  const grip = alterTurn()
  const strokes = new Float32Array(4).fill(3)
  let last = NaN, audio = NaN, frozen = 0, armed = false, kick = 0, snare = 0, hats = 0, slot = 0
  let clock = 0, flow = 0, swell = 0, bass = 0, glint = 0, spark = 0
  let open = 0, on = 0, power = 0, surge = 3, hits = 0, band = 0, bandAge = 1
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const dt = time - last, sound = music.now - audio
    const reset = !Number.isFinite(last) || dt < 0 || dt > .5 || sound < 0 || sound > .5
    last = time
    audio = music.now
    frozen = sound === 0 ? frozen + music.dt : 0
    const live = !reset && !music.silent && frozen < .06
    if (reset) {
      armed = false
      strokes.fill(3)
      kick = snare = hats = swell = bass = glint = band = 0
      surge = 3
    }
    if (+v.drop <= .15) armed = true
    const drop = armed || music.manualDrop?.action === 'start' ? +v.drop : 0
    const uOpen = grip(time, bpm, drop, +v.rate, +v.hold, +v.reveal, music, 2.1)
    const step = reset ? 0 : dt * +v.rate
    const ease = (from: number, to: number, speed: number) => from + (to - from) * (1 - Math.exp(-step * speed))

    // The current follows the direction of the grip. Grains rise along the
    // field while it is on and fall freely once it is cut, from any pose.
    surge = open < .01 && uOpen >= .01 ? 0 : surge + step
    if (uOpen !== open) on = Number(uOpen > open)
    if (reset) power = on
    power = ease(power, on, 13)
    open = uOpen

    const k = live ? +v.kick : 0
    for (let i = 0; i < strokes.length; i++) strokes[i] += step
    if (k > .4 && k - kick > .14) {
      slot = (slot + 1) % strokes.length
      strokes[slot] = 0
    }
    kick = k
    const load = live ? .55 * +v.subBody + .45 * +v.sub : 0
    swell = ease(swell, load, load > swell ? 14 : 4.5)
    const low = live ? +v.bass : 0
    bass = ease(bass, low, low > bass ? 6 : 2)
    const h = live ? +v.hats : 0
    if (h > .35 && h - hats > .12) spark = (spark + 1) % 997
    hats = h
    glint = Math.max(glint * Math.exp(-step * 9), h)

    // Each snare lands on another height and hops along the form while it fades.
    const s = live ? +v.snare : 0
    bandAge += step
    if (s >= .5 && snare < .5) {
      hits++
      bandAge = 0
    }
    snare = s
    band = s
    const from = [.75, 2.2, 1.35, 2.75][hits % 4], way = hits % 2 ? -1 : 1
    const hop = from + way * .34 * Math.min(4, Math.floor(bandAge * 24))
    clock += step
    flow += step * (.30 + .22 * bass + .16 * swell)
    return {
      uOpen, uPower: power, uSurge: Math.min(3, surge), uStrokes: strokes, uClock: clock, uFlow: flow,
      uSwell: swell, uClench: uOpen * bass, uTwist: uOpen * (.07 * Math.sin(.6 * clock) + .16 * bass),
      uGlint: glint, uSpark: spark, uBand: [-1.05 + (hop + 1.05) * (.3 + .7 * uOpen), band, way],
    }
  }
}
