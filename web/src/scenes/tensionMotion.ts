import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'
import { rootsBind } from './rootsMotion'

export const tensionBind = { ...rootsBind, snare: { ...rootsBind.kick, source: 'snare', release: .11 } }

export function tensionMotion() {
  const turn = alterTurn(), snares = new Float32Array(4).fill(3)
  let last = NaN, clock = 0, flow = 0, low = 0, stopped = 0
  let armed = false
  let age = 2, strength = 0, kick = 0, snare = 0, slot = 0, burst = 2, previous = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>, step: number) => {
    const elapsed = music.now - last
    last = music.now
    const seek = elapsed < 0 || elapsed > .5
    stopped = elapsed === 0 ? stopped + music.dt : 0
    const live = !music.silent && !seek && stopped < .06
    const dt = Math.min(.1, step) * +v.rate
    if (seek) armed = false
    if (+v.drop <= .15 || music.manualDrop?.action === 'start') armed = true
    const open = turn(time, bpm, armed ? +v.drop : 0, +v.rate, +v.hold, +v.reveal, music, .52)
    if (seek) {
      snares.fill(3)
      age = burst = 2
      low = strength = 0
    }
    clock += dt
    const k = live ? +v.kick : 0
    const s = live ? +v.snare : 0
    const hats = live ? +v.hats : 0
    const bass = live ? .43 * +v.bass + .32 * +v.subBody + .25 * +v.sub : 0
    low += (bass - low) * (1 - Math.exp(-music.dt * (bass > low ? 16 : 5)))
    flow += dt * (.84 + 1.1 * hats + .52 * s)
    age += dt
    if (k >= .46 && k - kick > .13) {
      age = 0
      strength = k
    }
    kick = k
    // Each snare bank lives out its trajectory even through a new onset.
    for (let i = 0; i < snares.length; i++) snares[i] += dt
    if (s >= .5 && snare < .5) {
      slot = (slot + 1) % snares.length
      snares[slot] = 0
    }
    snare = s
    burst = open >= .16 && previous < .16 ? 0 : burst + dt
    previous = open

    // Only the admitted reveal separates the halves. The damped weight
    // overshoots once and settles into a smaller breathing gap.
    const recoil = Math.max(0, Math.sin(burst * 28) * Math.exp(-7 * burst))
    const force = +v.intensity
    const punch = age < 1 ? Math.exp(-9 * age) * Math.cos(27 * age - .4) * strength * force : 0
    const twist = .35 + .12 * Math.sin(.87 * clock) + force * (.21 * low + .13 * punch)
    const gap = open * (.255 + .035 * Math.sin(2.7 * clock) + .32 * recoil + force * (.11 * low + .10 * punch))
    return {
      uOpen: open, uGap: gap, uTwist: twist, uPunch: punch, uBass: low * force,
      uClock: clock, uFlow: flow, uBurst: burst, uSnares: snares, uHats: hats,
      uWave: [Math.min(2, age), strength * force],
    }
  }
}
