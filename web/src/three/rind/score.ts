// КОРА · the cutting room. The broken clock and the tension of ПОД КОЖЕЙ; what the bark does with them. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import type { Setup } from './shots'

const REST: readonly Setup[] = ['canyon', 'plates', 'resin', 'limb', 'cleft', 'plates', 'resin']
const HOLD: readonly Setup[] = ['fall', 'burst', 'throat', 'gaze', 'limb', 'burst', 'throat', 'canyon']
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** The flight of a plate, as in field.frag. */
const arc = (t: number) => t < 0 || t > 1.05 ? 0 : 4 * t / 1.05 * (1 - t / 1.05)

export function score(tile = false) {
  const broken = clock(tile)
  let last = NaN, setup: Setup = 'canyon', strain = 0, steps = 0, take = 0, fallen = 0, since = 9, weight = NaN, tick = 0, hat = 0, shot = 0
  const blows = new Float32Array(16)
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last
    last = time
    if (t.cut || t.reset) {
      const next = t.tense ? 'lid' : t.on ? HOLD[t.phrase % HOLD.length] : REST[t.phrase % REST.length]
      setup = next
      take = ++shot
      if (t.burst) fallen = 0
    }
    strain = t.tense ? strain + dt * (sync.bpm || 174) / 60 : 0
    // The cracks shut one ring after another, on every half beat.
    steps = t.tense ? steps + (Math.floor(strain * 2) / 2 - steps) * (1 - Math.exp(-dt * 22)) : 0
    since = t.weight !== weight ? 0 : since + t.advance
    weight = t.weight
    if (v.hats >= .5 && hat < .5) tick++
    hat = v.hats
    // It falls in jerks: a heavy beat drops it through several leaves.
    if (t.on) fallen += t.birth < .7 ? dt * mix(7, 13, smooth(t.birth / .3)) : t.advance * 1.7

    let jolt = 0 // the lens stands on the bark
    for (let i = 0; i < 4; i++) {
      const [x, y, age, force] = t.waves.subarray(4 * i, 4 * i + 4)
      blows.set([x * .35, (y - 6) * 1.1, age, Math.abs(force) / 52], 4 * i)
      jolt += arc(age - .15) * force / 52
    }
    const breath = .5 + .5 * Math.sin(t.sim * 1.3), shut = t.tense ? smooth(steps / 6) : 0, eye = t.on ? 1 - Math.exp(-t.birth * 7) : p.uOpen
    return {
      cut: t.cut, reset: t.reset, burst: t.burst, on: t.on, tense: t.tense, still: t.still, beat: t.beat, weight: t.weight, phrase: t.phrase, birth: t.birth, sim: t.sim, advance: t.advance, hush: t.hush,
      setup, side: t.side, orbit: t.orbit, u: t.u, take, fallen, strain, since, blows, jolt, time,
      heavy: .5 * Math.sin(Math.min(1, since) * Math.PI) + .25 * t.pressure, light: t.on ? 1 : mix(.62, .4, t.hush), cold: t.on ? .5 : 1, glow: t.on ? 1 : mix(1.25, .1, shut),
      throat: [t.on ? .42 : 0, since, .25 * Math.sin(t.sim * .7)],
      bark: {
        uGap: t.on ? .14 + (setup === 'burst' ? .3 : .16) * Math.exp(-2 * since) : t.tense ? .24 : .1 + .2 * t.pressure * breath, uMain: t.on ? .07 : mix(.16 + .2 * t.pressure * breath, .012, shut), uShut: t.tense ? 4.6 - .95 * steps : 20, uHair: t.tense ? shut * shut : 0, uDusk: t.on ? .45 : 0, uDrift: t.sim * .03,
        uEye: 2.3 * eye, uHoleA: 2.3 * eye, uHoleB: 1.75, uSwell: shut, uThrow: t.on ? 3.4 : 1, uHigh: t.on ? 2.3 : 1, uBreath: t.sim * .9, uAir: .5 + t.pressure, uTick: tick, uTremble: t.flutter,
      },
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
