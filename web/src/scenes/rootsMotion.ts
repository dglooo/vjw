import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import { subMothBind } from './subMothMotion'
import type { MusicFrame } from './musicTail'

const { kick, sub, bass, drop } = subMothBind
export const rootsBind = { kick, bass, sub, subBody: { ...sub, source: 'subBody' }, hats: { ...kick, source: 'hats' }, drop }

// Each onset owns its plume until it dissipates. A fresh peak can arrive
// before the previous drum envelope has crossed a fixed low threshold.
function bursts(count: number) {
  const ages = new Float32Array(count).fill(2)
  let slot = 0, previous = 0
  return (dt: number, level: number, reset: boolean) => {
    if (reset) ages.fill(2)
    else for (let i = 0; i < ages.length; i++) ages[i] += dt
    const hit = level >= .45 && level - previous > .13
    previous = level
    if (hit) {
      slot = (slot + 1) % count
      ages[slot] = 0
    }
    return { ages, age: ages[slot], hit }
  }
}

export function rootsMotion() {
  const bloom = alterTurn(), dust = bursts(4), petals = bursts(12)
  let last = NaN, phase = 0, strength = 0, stalled = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const elapsed = music.now - last
    last = music.now
    const seek = elapsed < 0 || elapsed > .5
    stalled = elapsed === 0 ? stalled + music.dt : 0
    const reset = seek || !Number.isFinite(elapsed)
    const dt = elapsed > 0 && !seek ? elapsed : music.dt
    const live = !music.silent && !seek && stalled < .06
    const open = bloom(time, bpm, +v.drop, +v.rate, +v.hold, +v.reveal, music, 1.48)
    const drum = dust(dt, live ? +v.kick : 0, reset)
    const wind = petals(dt, live && open > .42 ? +v.hats : 0, reset)
    if (reset) phase = 0
    if (drum.hit) strength = +v.kick

    // Immediate throw, then a damped return through the rest plane. Keep
    // travel in reserve for a full-strength kick even at maximum bass depth.
    const t = drum.age
    const punch = t < .42 ? strength * Math.sin(.68 + 46*t) * Math.exp(-13*t) * +v.kickStroke : 0
    // sub measures change from the short mean. subBody preserves a long
    // sustained note. Their pressure drives both excursion and flutter speed.
    const low = live ? .42 * +v.bass + .38 * +v.subBody + .20 * +v.sub : 0
    phase = (phase + dt * (21 + 30*low) * Math.min(1, 6*low)) % (2 * Math.PI)
    const rumble = +v.bassDepth * low * (.13 + .34 * Math.sin(phase) + .06 * Math.sin(2*phase))
    return {
      uStroke: punch + rumble, uKick: punch, uBass: rumble, uOpen: open,
      uDust: drum.ages, uPetals: wind.ages,
    }
  }
}
