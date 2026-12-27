import { BAND_COUNT, easeBars } from '../audio/energy'
import type { Sources } from '../bind'
import type { Value } from '../fx/types'
import type { MusicFrame } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'

export const phaseShiftBind = {
  ...tensionBind,
  mid: { ...tensionBind.bass, source: 'mid' },
  reese: { ...tensionBind.sub, source: 'reese' },
}

const bands = Array.from({ length: BAND_COUNT }, (_, i) => 'band' + i)

export function phaseShiftMotion() {
  // Share the reversible drop, slow sub pressure and four independent kick fronts.
  const wave = pelagiaMotion()
  const target = new Float32Array(BAND_COUNT), levels = new Float32Array(BAND_COUNT)
  let last = NaN, red = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>, s?: Readonly<Sources>) => {
    const pose = wave(time, bpm, music, v)
    const elapsed = music.now - last
    last = music.now
    const reset = elapsed < 0 || elapsed > .5 || music.manualDrop?.reset
    if (reset) levels.fill(0)
    const live = !reset && !music.silent
    const dt = Math.min(.1, music.dt)
    const mid = live ? +v.mid : 0, reese = live ? +v.reese : 0
    // Changing the speed, rather than the phase, keeps the filaments continuous across transients.
    red += dt * +v.rate * (1.15 + 1.55 * mid + 2.8 * reese)
    for (let i = 0; i < bands.length; i++) target[i] = live ? s?.[bands[i]] ?? 0 : 0
    easeBars(levels, target, 1 - Math.exp(-dt * 32), 1 - Math.exp(-dt * 10))
    return { ...pose, uRed: red, uMid: mid, uReese: reese, uSnare: live ? +v.snare : 0, uBands: levels }
  }
}
