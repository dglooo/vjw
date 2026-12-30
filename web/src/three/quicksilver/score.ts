// ЖИДКИЙ КУБ · the cutting room: a blow from inside, the pull back, the snap of the edge. The broken clock and the tension of ПОД КОЖЕЙ; what the metal does with them. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import type { Setup } from './shots'

const REST: readonly Setup[] = ['low', 'edge', 'high', 'face']
const HOLD: readonly Setup[] = ['strike', 'wall', 'top', 'gate', 'stairs']
const HANG = 1.35 // beats a mass stays in the air before the solid wants it back
const RAIN = 7 // beats from the release until the cube stands again
const LAG = 32, TICK = 1 / 120 // the past of the splash, for the ends of the ropes
const SHARP = .014 // radius of an edge
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const hash = (x: number) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s) }

export function score(tile = false) {
  const broken = clock(tile), past = new Float32Array(LAG), rings = new Float32Array(32)
  let last = NaN, setup: Setup = 'low', seed = 1, on = false, after = false, gone = 99, strain = 0, take = 0, age = 9
  let out = 0, flow = 0, since = 9, force = 1, rest = 0, kick = 0, weight = NaN, melt = 0, wave = 0, phase = 0, swell = 0, load = 0, still = false
  let sim = 0, push = 0, flown = 0, flare = 0, tick = 0, hat = 0, ring = 0, drip = 0
  const reach = (lag: number) => {
    const x = Math.min(LAG - 1.001, lag / TICK), i = Math.floor(x)
    return mix(past[i], past[i + 1], x - i)
  }
  function ripple(x: number, z: number, size: number) {
    ring = (ring + 1) % 8
    rings.set([x, z, 0, size], 4 * ring)
  }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * (sync.bpm || 174) / 60
    last = time
    age += dt
    if (t.reset) {
      gone = 99
      after = false
      out = flow = strain = melt = wave = load = push = 0
      age = since = 9
      past.fill(0)
      rings.fill(0)
    }
    if (on && !t.on) { // it lets go: everything in the air falls, and the shot stays on it until the next cut
      gone = 0
      after = true
    }
    on = t.on
    gone += step
    const raining = gone < RAIN && !on, tense = t.tense && !raining && !p.uOpen
    if (on || tense || (t.cut && !raining)) after = false
    const scene: Setup = on ? HOLD[t.phrase % HOLD.length] : after ? 'rain' : tense ? 'shrink' : REST[t.phrase % REST.length]
    if (scene !== setup || (t.cut && !raining && !tense) || t.reset) {
      setup = scene
      seed = ++take
      if (on) {
        // Every phrase of the hold begins molten and pulls itself together into another solid.
        melt = t.burst ? .35 : 1
        out = t.burst ? .8 : .9
        flow = t.burst ? 13 : 5
        past.fill(.92 * out) // it is in the air from the first frame
        since = age = 0
        force = 1
        push = t.burst ? 1.1 : .5
        load = 0
        ripple(0, 0, t.burst ? .3 : .16)
        if (t.burst) flare = 1 // paid for by the drop input
      } else if (!raining && !tense) {
        out = flow = 0
        since = 9
        past.fill(0)
      }
    }
    strain = tense ? strain + step : 0

    // Kick: a mass is knocked out of the face. Without a drum it still leans out on 1 and 3.
    const struck = v.kick >= .45 && kick < .45, heavy = t.weight !== weight
    kick = v.kick
    weight = t.weight
    since += t.still ? 0 : step
    if (!tense && !raining && (struck || heavy) && age > .1) {
      if (since > 1.4) {
        since = 0
        rest++
        force = v.force * (on ? 1 : struck ? .86 : .5) * (rest % 2 ? 1 : .84)
        flow += 17 * force
        push += .35 * force
        melt = Math.max(melt, on ? .22 : .12)
        ripple(.9 * Math.sin(rest * 2.4), 1.2, .1 * force)
      } else if (struck) flow += 5 * v.force
    }
    still = t.still && !tense && !raining
    const want = tense || raining || since > HANG ? 0 : force * (1 + .07 * since), closed = out < .06
    for (let left = still ? 0 : dt; left > 1e-6; left -= TICK) {
      const d = Math.min(left, TICK), home = want === 0
      flow += ((want - out) * (raining ? 0 : home ? 210 : 150) - flow * (home ? 17 : 20)) * d
      out += flow * d
      if (out < -.03) {
        out = -.03
        flow = 0
      }
      past.copyWithin(1, 0)
      past[0] = out
      sim += d * (t.on ? 1.1 : .9) * v.pace
    }
    // The edge snaps shut and the whole face rings.
    if (!closed && out < .06 && !raining) {
      wave = tense ? .012 : .035
      phase = 0
    }
    wave *= Math.exp(-dt * 5)
    phase += dt * 34
    flare *= Math.exp(-dt * 5)
    melt *= Math.exp(-dt * (on ? 5.5 : 7))
    push *= Math.exp(-(still ? 0 : dt) * 3)
    flown += push * (still ? 0 : dt)
    load += ((on ? 0 : smooth(v.build / .4)) - load) * (1 - Math.exp(-dt * 1.5))
    swell += (.1 * v.bass * (1 - .8 * load) - swell) * (1 - Math.exp(-dt * 9))
    if (v.hats >= .5 && hat < .5) {
      tick++
      if (!tense) ripple(2.6 * (hash(tick) - .5), 1.2 + 1.3 * hash(tick * 1.7), .025)
    }
    hat = v.hats
    // The rain: every drop that arrives leaves a ring.
    drip += raining && gone < 3.2 ? step * 5 : 0
    for (; drip >= 1; drip--) ripple(3 * (hash(++rest) - .5), 2.6 * hash(rest * 1.3) - .4, .09)
    for (let i = 0; i < 8; i++) {
      rings[4 * i + 2] += dt
      if (rings[4 * i + 2] > 3.5) rings[4 * i + 3] = 0
    }

    const seconds = gone * 60 / (sync.bpm || 174), fall = raining ? 4.6 * seconds ** 2 : 0, sunk = raining && gone < 3
    const up = raining ? smooth((gone - 3) / 2.6) : 1, tight = tense ? smooth(strain / 9) : 0
    if (raining && gone > 3) {
      out = flow = 0
      past.fill(0)
    }
    return {
      cut: t.cut, burst: t.burst, on, tense, raining, time, sim, setup, seed, side: after ? 1 : t.side, u: t.u, orbit: t.orbit, out: Math.max(0, out), reach, still,
      size: mix(1 - .1 * load, .58, tight), rise: raining ? (sunk ? -1.75 * smooth(gone / 2.2) : -1.75 * (1 - up) + .05 * Math.sin(gone * 5) * up * Math.exp(-Math.max(0, gone - 5.2))) : 0,
      fall: raining && gone < 3 ? fall : 0, bevel: SHARP * (1 - .65 * tight) + .3 * melt + (raining ? .3 * (sunk ? smooth(gone / 1.6) : 1 - up) : 0), swell: swell * (1 - tight),
      wave: [wave, phase] as readonly [number, number], bead: 1 + .6 * Math.max(0, -flow) / 8, calm: tense ? .5 * (1 - smooth(strain / 6)) : raining ? 1.3 : on ? 1 : .8,
      slit: 1 - .86 * tight, flare, rings,
      swarm: { glass: ['low', 'strike', 'rain'].includes(setup), drawn: tense ? Math.min(1, strain / 12) : raining ? (gone < 3 ? 0 : 1) : on ? 0 : Math.max(0, 1 - (gone - RAIN) / 6), push: push + .25 * Math.max(0, out), fall, tick, hat: v.hats, flown },
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
