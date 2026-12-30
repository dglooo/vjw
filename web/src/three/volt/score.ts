// АТЛЕТИКА ЗВУКА · DJ Разряд · the cutting room: charge, blow, the live current, release. The broken clock and the tension of
// ПОД КОЖЕЙ, as in РАЗРЯД; here with two bundles, a gate of letters, and what the drums do to them. Pure logic, no GL.
import type { FrameInput, ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import { SHOTS, type Setup } from './shots'
import { ARCS } from './tree'

const REST: readonly Setup[] = ['word', 'edge', 'low', 'row']
const HOLD: readonly Setup[] = ['whole', 'close', 'along', 'sheet', 'under']
const GLOW = .48 // the current that stays between two blows
const RUN = .15 // s for a pulse to reach its target
/** Light of a blow by its age, s. A blow that the flash budget refused only fades in. */
export const burn = (age: number, paid: boolean, peak: number) => paid ? GLOW + (peak - GLOW) * Math.exp(-Math.max(0, age - .1) / .3) : GLOW * smooth(age / .9)
/** What the current does now on the metal: an arc over a gap, one that creeps along an edge, a ring round a contact. Letter -1: where bundle `of` lands. */
export interface Born { slot: number; kind: 'gap' | 'creep' | 'ring'; letter: number; other: number; of: 0 | 1; seed: number }
interface Arc { age: number; life: number; kind: Born['kind']; force: number; of: number }

export function score(tile = false) {
  const broken = clock(tile)
  let seed = 4, dice = 7 // both picked by eye
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647
  let last = NaN, setup: Setup = 'word', take = 0, side = 1, strain = 0, tries = 0, on = false, gate = 0, slide = 0
  let kick = 0, hat = 0, still = false, hit = 9, weight = NaN, beatOf = 0, gone = 9, paid = true, age = 9, jolt = 0, matter = 0, stiff = 0, pull = 0, load = 0, next = 0, blows = 0
  const letters = new Float32Array(4 * 13), speed = new Float32Array(2 * 13)
  const run = [{ at: 2, force: 0, seed: 1 }, { at: 2, force: 0, seed: 1 }]
  const arcs: Arc[] = Array.from({ length: ARCS }, () => ({ age: 9, life: 0, kind: 'creep', force: 0, of: 0 }))
  const knock = (letter: number, force: number) => { speed[2 * letter] += force; speed[2 * letter + 1] -= .22 * Math.abs(force) }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop, budget?: FrameInput['flashBudget']) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * (sync.bpm || 174) / 60, born: Born[] = [], landed = [false, false], struck = [false, false]
    last = time
    const spawn = (kind: Born['kind'], letter: number, other: number, of: 0 | 1, life: number, force: number) => {
      const slot = next++ % ARCS
      arcs[slot] = { age: 0, life, kind, force, of }
      born.push({ slot: slot + 2, kind, letter, other, of, seed: Math.floor(rand() * 9999) })
    }
    if (t.reset) {
      gate = p.uOpen > .5 ? 1 : 0
      slide = jolt = stiff = pull = load = 0
      gone = age = 9
      letters.fill(0)
      speed.fill(0)
      for (const a of arcs) a.age = 9
      for (const r of run) r.at = 2
    }
    const leaving = !t.on && p.uOpen > 0
    if (on && !t.on) gone = 0
    on = t.on
    const tense = t.tense && gone >= 5 && !p.uOpen, was = strain > 0
    if (t.cut || t.reset || tense !== was) {
      take++
      if (t.on) {
        setup = HOLD[t.phrase % HOLD.length]
        side = Math.floor(t.phrase / HOLD.length) % 2 ? -1 : 1
        // The drop input has paid for the first blow. Every other one asks the shared budget.
        paid = t.burst || !!budget?.admit()
        age = -dt
        seed++
        jolt = 1
        for (const [i, r] of run.entries()) {
          r.at = 2
          r.force = 0
          r.seed = 10 * seed + i
          struck[i] = landed[i] = true
        }
        for (let i = 0; i < 13; i++) knock(i, (i % 2 ? -1 : 1) * (t.burst ? 2.6 : 1.1) * (.6 + .8 * rand()))
        for (const of of [0, 1] as const) spawn('ring', -1, -1, of, .5, 1)
        if (t.burst) slide = 5.5
      } else {
        setup = tense ? 'last' : REST[t.phrase % REST.length]
        side = t.phrase % 2 ? -1 : 1
      }
    }
    strain = tense ? strain + step : 0
    age += dt
    gone += step

    // Kick. Closed: the letters take it, and one contact sparks. Open: a pulse runs along one bundle, then along the other.
    const heard = v.kick >= .45 && kick < .45, heavy = t.weight !== weight
    kick = v.kick
    weight = t.weight
    hit += step
    if ((heard || heavy && hit > 1.7) && !t.reset) {
      hit = 0
      blows++
      pull += 9 * v.force
      if (t.on && age > .22) {
        const r = run[beatOf ^= 1]
        r.at = -.12
        r.force = v.force
        r.seed = 10 * seed + blows * 2 + beatOf
        struck[beatOf] = true
      } else if (!t.on && !tense) {
        const i = [1, 5, 9, 2, 6, 11, 3, 0][blows % 8]
        for (let k = 0; k < 13; k++) knock(k, .25 * v.force * (k % 2 ? 1 : -1))
        knock(i, 1.5 * v.force)
        spawn('ring', i, -1, i > 3 && i < 8 ? 1 : 0, .3, .5 * v.force)
      } else if (tense) for (let k = 0; k < 13; k++) knock(k, .2 * v.force * (k % 2 ? 1 : -1))
    }
    for (const [i, r] of run.entries()) {
      const before = r.at
      if (r.at < 2 && !t.still) r.at += dt / RUN
      if (before < 1 && r.at >= 1 && r.force && t.on) {
        landed[i] = true
        jolt = Math.max(jolt, .5)
        spawn('ring', -1, -1, i as 0 | 1, .42, .9)
      }
    }
    // Snare: an arc jumps from letter to letter, and then nothing moves but the lens.
    if (t.still && !still && !tense) {
      const pairs = [[1, 2], [5, 6], [0, 1], [9, 10], [6, 7], [2, 3], [4, 5], [10, 11]][Math.floor(rand() * 8)]
      spawn('gap', pairs[0], pairs[1], pairs[0] > 3 ? 1 : 0, t.on ? .3 : .52, .85)
    }
    still = t.still
    if (v.hats >= .5 && hat < .5 && !tense) spawn('creep', Math.floor(rand() * 13), -1, rand() < .5 ? 0 : 1, .16 + .12 * rand(), .5)
    hat = v.hats
    // The build charges the letters: small arcs come faster, the dust stands up, the gate shivers.
    load += (t.on ? 0 : smooth(v.build / .45) - load) * (1 - Math.exp(-dt * 1.5))
    if (tense && Math.floor(strain * 2) !== Math.floor((strain - step) * 2)) spawn('creep', [2, 5, 3, 4, 1, 6][Math.floor(strain * 2) % 6], -1, strain * 2 % 2 < 1 ? 0 : 1, .2, .6)

    // Matter: steel on cables, sparks, dust. The snare stops all of it.
    const frozen = t.still && !tense, d = frozen ? 0 : dt
    matter += d * (1 + .5 * Math.exp(-6 * hit))
    for (const a of arcs) if (!frozen) a.age += dt
    for (let left = d; left > 1e-6; left -= .008) {
      const h = Math.min(left, .008), want = t.on ? 1 : tense ? .02 + .02 * Math.min(1, strain / 8) : 0
      // The blow throws the wings open and they swing past; they come home slowly and stop hard.
      slide += ((want - gate) * (t.on ? 75 : 11) - slide * (t.on ? 9 : 5)) * h
      gate += slide * h
      if (gate < 0) { gate = 0; if (slide < -.12) for (let i = 0; i < 8; i++) knock(i, -.9 * slide); slide *= -.22 }
      for (let i = 0; i < 13; i++) {
        const stand = i > 7 ? 3 : 1
        speed[2 * i] += (-70 * stand * letters[4 * i] - 2.6 * speed[2 * i]) * h
        letters[4 * i] += speed[2 * i] * h
        speed[2 * i + 1] += (-260 * letters[4 * i + 2] - 9 * speed[2 * i + 1]) * h
        letters[4 * i + 2] += .22 * speed[2 * i + 1] * h
        letters[4 * i + 1] = .5 * letters[4 * i] * (i % 3 - 1)
      }
      pull += (-90 * stiff - 9 * pull) * h
      stiff += pull * h
    }
    jolt *= Math.exp(-dt * 6)

    // Every two beats the leaders feel for the person again: in steps, a little further. They never touch.
    tries = Math.floor(strain / 2)
    const way = strain - 2 * tries, reach = Math.min(.84, .4 + .1 * tries), breath = 1 - smooth((way - 1.7) / .25)
    const peak = SHOTS[setup].peak, light = t.on ? burn(age, paid, peak) : leaving ? .3 * p.uOpen ** 1.5 : tense ? .45 * smooth(strain / 1.5) * breath : 0
    const bundle = (i: 0 | 1) => {
      const { at, force } = run[i], pulse = at > -.2 && at < 1.35 ? force : 0
      return {
        light: light * (1 + .12 * pulse), front: t.on ? Math.min(1.05, .35 + age / .045) : tense ? reach * Math.min(1, (1 + Math.floor(way * 5)) / 6) : 1.05, girth: t.on ? .8 + .4 * Math.exp(-age / .32) : tense ? .5 : .5,
        surge: [at, pulse] as const, seed: tense ? 900 + 20 * take + 2 * tries + i : run[i].seed,
      }
    }
    return {
      ...t, setup, side, tense, take, age, light, paid, gate, letters, struck: tense ? [way < step + 1e-6 || strain <= step, way < step + 1e-6 || strain <= step] : struck, landed: landed.map(x => x && t.on), born, matter, jolt,
      bundles: [bundle(0), bundle(1)] as const, great: t.on && age === 0, alive: t.on || leaving || tense, leaving, rain: gone < 5 && !t.on, gone: leaving ? smooth(1.7 * (1 - p.uOpen)) : 0,
      arcs: arcs.map(a => {
        const k = a.age / Math.max(.01, a.life), fade = Math.max(0, 1 - Math.max(0, k - .55) / .45)
        // A ring runs outwards and is gone; an arc over a gap stands; one that creeps feels its way.
        return a.kind === 'gap' ? { light: k < 1 ? a.force * fade : 0, front: Math.min(1.05, a.age / .03), tail: 0, of: a.of } : { light: k < 1 ? a.force * fade : 0, front: Math.min(1.05, k * 1.7), tail: Math.max(0, 1.5 * k - .5), of: a.of }
      }),
      pair: Math.floor(t.phrase / 2) % 2, // the two colours hold for two phrases
      stiff: Math.min(1.2, Math.max(0, .12 + stiff + (t.on ? .25 : .75 * load + (tense ? .3 * smooth(strain / 4) : 0)))), load,
      breath: (.2 + 1.1 * p.uPressure) * (t.on ? .8 : 1), cold: t.on ? .7 : tense ? 1 - .5 * smooth(strain / 5) : 1, fill: t.on ? .95 : tense ? 1 - .45 * smooth(strain / 5) : 1,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
