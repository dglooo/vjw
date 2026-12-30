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
  let last = NaN, setup: Setup = 'canyon', strain = 0, steps = 0, take = 0, fallen = 0, since = 9, weight = NaN, tick = 0, hat = 0, shot = 0, gulp = 0, pull = 0
  const blows = new Float32Array(16), beats = new Float32Array(16)
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last
    last = time
    if (t.cut || t.reset) {
      const next = t.tense ? 'lid' : t.on ? HOLD[t.phrase % HOLD.length] : REST[t.phrase % REST.length]
      setup = next
      take = ++shot
      if (t.burst) fallen = 0
    }
    // Let go, the lens is still inside and sees the bark heal over it.
    if (!t.on && p.uOpen > 0) setup = 'heal'
    else if (setup === 'heal') setup = REST[t.phrase % REST.length]
    strain = t.tense ? strain + dt * (sync.bpm || 174) / 60 : 0
    // The cracks shut one ring after another, on every half beat. A real riser may be seen only four beats before its drop.
    steps = t.tense ? steps + (Math.floor(strain * 2) / 2 - steps) * (1 - Math.exp(-dt * 22)) : 0
    const heavy = t.weight !== weight
    since = heavy ? 0 : since + t.advance
    weight = t.weight
    // Open, it gulps on every heavy beat: a spring that is struck, on the same broken clock.
    if (heavy && t.on && t.birth > .5) {
      pull += 9 * v.force
      beats.copyWithin(4, 0, 12)
      beats.set([.9 * t.side * (weight % 2 ? 1 : -1), weight % 3 - 1, 0, v.force])
    }
    for (let left = t.on ? t.advance : 0; left > 0; left -= .02) {
      const d = Math.min(left, .02)
      pull -= (44 * gulp + 7 * pull) * d
      gulp += pull * d
    }
    if (!t.on) gulp = pull = 0
    for (let i = 2; i < 16; i += 4) beats[i] += t.advance
    if (v.hats >= .5 && hat < .5) tick++
    hat = v.hats
    // It falls in jerks: a heavy beat drops it through several leaves.
    if (t.on) fallen += t.birth < .7 ? dt * mix(7, 13, smooth(t.birth / .3)) : t.advance * 1.7

    let jolt = 0 // the lens stands on the bark
    for (let i = 0; i < 4; i++) {
      const [x, y, age, force] = t.waves.subarray(4 * i, 4 * i + 4)
      if (t.on) blows.set(beats.subarray(4 * i, 4 * i + 4), 4 * i)
      else blows.set([x * .35, (y - 6) * 1.1, age, Math.abs(force) / 52], 4 * i)
      jolt += arc(blows[4 * i + 2] - .15) * blows[4 * i + 3]
    }
    const breath = .5 + .5 * Math.sin(t.sim * 1.3), shut = t.tense ? smooth(steps / 4) : 0, throb = Math.exp(-4 * (strain % 1)), // on every beat the closed lid twitches
      eye = t.on ? (1 - Math.exp(-t.birth * 7)) * (1 - .55 * gulp) : p.uOpen
    return {
      cut: t.cut, burst: t.burst, on: t.on, tense: t.tense, still: t.still, birth: t.birth, sim: t.sim, advance: t.advance, hush: t.hush,
      setup, side: t.side, orbit: t.orbit, u: t.u, take, fallen, blows, jolt, time,
      heavy: .5 * Math.sin(Math.min(1, since) * Math.PI) + .25 * t.pressure, light: t.on ? 1.2 : mix(.66, .4, t.hush), cold: t.on ? .8 : 1, glow: t.on ? 1 : mix(1.25, .1, shut),
      throat: [t.on ? .42 : 0, since, .25 * Math.sin(t.sim * .7)],
      bark: {
        uGap: t.on ? .14 + (setup === 'burst' ? .3 : .16) * Math.exp(-2 * since) : t.tense ? .24 : .1 + .2 * t.pressure * breath, uMain: t.on ? .07 : mix(.16 + .2 * t.pressure * breath, .012 + .016 * throb, shut), uShut: t.tense ? 4.6 - 1.4 * steps : 20, uHair: t.tense ? shut * shut * (.25 + .5 * throb) : 0, uDrift: t.sim * .03,
        uEye: 2.3 * eye, uHoleA: 2.3 * eye, uHoleB: 1.75 * (1 - .5 * gulp), uSwell: shut * (1 + .8 * throb), uThrow: t.on ? 3.4 : 1, uHigh: t.on ? 2.3 : 1, uBreath: t.sim * .9, uAir: .5 + t.pressure, uTick: tick, uTremble: t.tense ? .6 : t.flutter,
      },
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
