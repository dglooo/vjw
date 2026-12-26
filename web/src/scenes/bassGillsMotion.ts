import type { Value } from '../fx/types'
import { rootsMotion } from './rootsMotion'
import type { MusicFrame } from './musicTail'

// The same drum, sub and musicTail as КОРНИ. Tissue follows the pressure
// envelope, independently of the much faster piston and its recoil.
export function bassGillsMotion() {
  const driver = rootsMotion()
  let last = NaN, stalled = 0, pressure = 0, hats = 0, armed = false
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const delta = music.now - last
    last = music.now
    const seek = delta < 0 || delta > .5
    if (seek) {
      pressure = hats = 0
      armed = false
    }
    // A drop already high when we select this scene belongs to the old one.
    if (+v.drop <= .15 || music.manualDrop?.action === 'start') armed = true
    const pose = driver(time, bpm, music, armed ? v : { ...v, drop: 0 })
    stalled = delta === 0 ? stalled + music.dt : 0
    const dt = delta > 0 && !seek ? delta : music.dt
    const live = !music.silent && !seek && stalled < .06
    const low = live ? .46 * +v.bass + .36 * +v.subBody + .18 * +v.sub : 0
    pressure += (low - pressure) * (1 - Math.exp(-dt * (low > pressure ? 18 : 5)))
    hats = Math.max(live ? +v.hats : 0, hats * Math.exp(-14 * dt))
    return { ...pose, uPressure: pressure, uHats: hats, uTime: time, uGills: +v.gills }
  }
}
