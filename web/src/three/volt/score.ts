// АТЛЕТИКА ЗВУКА · DJ Разряд · the cutting room: charge, blow, separate strikes with the dark between them, release. The broken clock and
// the tension of ПОД КОЖЕЙ, as in РАЗРЯД; here with two ways for the current, a gate of letters, and what the drums do to them. Pure logic, no GL.
import type { FrameInput, ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import { landing, SHOTS, type Setup } from './shots'
import { burning, OUT, REFUSED, strike } from './strike'
import { ARCS } from './tree'

const REST: readonly Setup[] = ['word', 'edge', 'low', 'row']
const HOLD: readonly Setup[] = ['whole', 'close', 'along', 'sheet', 'under']
/** What the current does now on the metal: an arc over a gap, one that creeps along an edge, a ring round a contact. Letter -1: where strike `of`
 *  lands. `turn`: 0 it begins, 1… it jumps again in the same place. */
export interface Born { slot: number; kind: 'gap' | 'creep' | 'ring'; letter: number; other: number; of: 0 | 1; seed: number; turn: number }
interface Arc extends Born { age: number; life: number; force: number; again: number }

export function score(tile = false) {
  const broken = clock(tile)
  let seed = 4, dice = 7 // both picked by eye
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647
  let last = NaN, setup: Setup = 'word', take = 0, side = 1, strain = 0, tries = 0, on = false, gate = 0, slide = 0
  let kick = 0, snare = 0, hat = 0, still = false, hit = 9, weight = NaN, beatOf = 0, gone = 9, big = 9, age = 9, jolt = 0, matter = 0, stiff = 0, pull = 0, load = 0, next = 0, beats = 0, dark = 9, quiet = 9 // s since a strike lit the room, and since the last one was sent
  const letters = new Float32Array(4 * 13), speed = new Float32Array(2 * 13)
  const blows = [{ ...OUT }, { ...OUT }], laid = [-1, -1] // which stroke of each is drawn
  const arcs: Arc[] = Array.from({ length: ARCS }, (_, i) => ({ slot: i + 2, age: 9, life: 0, kind: 'creep', force: 0, of: 0, letter: 0, other: 0, seed: 0, turn: 0, again: 9 }))
  const knock = (letter: number, force: number) => { speed[2 * letter] += force; speed[2 * letter + 1] -= .22 * Math.abs(force) }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop, budget?: FrameInput['flashBudget']) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * (sync.bpm || 174) / 60, born: Born[] = [], landed = [false, false], struck = [false, false], again = [false, false]
    last = time
    const spawn = (kind: Born['kind'], letter: number, other: number, of: 0 | 1, life: number, force: number) => {
      const slot = next++ % ARCS, one: Arc = { slot: slot + 2, age: 0, life, kind, force, of, letter, other, seed: Math.floor(rand() * 9999), turn: 0, again: .04 + .05 * rand() }
      arcs[slot] = one
      born.push(one)
    }
    /** The drop input has paid for the first light. Every other strike asks the shared budget, and never more than twice a second. */
    const ask = () => { const yes = t.burst || dark > .5 && !!budget?.admit(); if (yes) dark = 0; return yes }
    /** `late`: s until its leader starts. */
    const strikes = (i: 0 | 1, force: number, paid: boolean, late = 0) => {
      blows[i] = { ...strike(++seed, force, SHOTS[setup].peak * (paid ? force : REFUSED)), age: -late - dt }
      laid[i] = -1
      struck[i] = true
      quiet = 0
    }
    if (t.reset) {
      gate = p.uOpen > .5 ? 1 : 0
      slide = jolt = stiff = pull = load = 0
      gone = age = big = dark = quiet = 9
      letters.fill(0)
      speed.fill(0)
      for (const a of arcs) a.age = 9
      for (const i of [0, 1]) blows[i] = { ...OUT }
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
        // The biggest ones: two at once, right across the picture.
        const paid = ask()
        strikes(0, 1, paid)
        strikes(1, 1, paid, .07)
        age = -dt
        big = 0
        jolt = 1
        for (let i = 0; i < 13; i++) knock(i, (i % 2 ? -1 : 1) * (t.burst ? 2.6 : 1.1) * (.6 + .8 * rand()))
        if (t.burst) slide = 5.5
      } else {
        setup = tense ? 'last' : REST[t.phrase % REST.length]
        side = t.phrase % 2 ? -1 : 1
      }
    }
    strain = tense ? strain + step : 0
    age += dt
    dark += dt
    quiet += dt
    big += dt
    gone += step

    // Kick. At rest the letters take it, and one contact sparks.
    const heard = v.kick >= .45 && kick < .45, heavy = t.weight !== weight, clap = v.snare >= .5 && snare < .5
    kick = v.kick
    snare = v.snare
    weight = t.weight
    hit += step
    if ((heard || heavy && hit > 1.7) && !t.reset) {
      hit = 0
      beats++
      pull += 9 * v.force
      if (!t.on && !tense) {
        const i = [1, 5, 9, 2, 6, 11, 3, 0][beats % 8]
        for (let k = 0; k < 13; k++) knock(k, .25 * v.force * (k % 2 ? 1 : -1))
        knock(i, 1.5 * v.force)
        spawn('ring', i, -1, i > 3 && i < 8 ? 1 : 0, .3, .5 * v.force)
      } else if (tense) for (let k = 0; k < 13; k++) knock(k, .2 * v.force * (k % 2 ? 1 : -1))
    }
    // In the hold every kick is a strike, now from one side, now from the other, and a snare too when it has been dark for a moment. A full one once a bar.
    if (t.on && !t.reset && quiet > (heard ? .3 : .45) && (heard || heavy || clap)) {
      const full = big > 1.3
      if (full) big = 0
      strikes((beatOf ^= 1) as 0 | 1, (full ? .9 : .55) * Math.min(1.1, v.force), ask())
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
    for (const a of arcs) {
      a.age += dt
      if (a.age < a.again || a.age > .8 * a.life) continue
      a.again = a.age + .04 + .05 * rand()
      a.turn++
      if (!born.includes(a)) born.push(a)
    }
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

    // The build: leaders feel for the person from both sides, sooner and further every time, and go out. They never touch.
    tries -= step
    if (tense && tries <= 0) {
      tries = Math.max(.5, 2 - .12 * strain)
      const i = (beatOf ^= 1) as 0 | 1
      blows[i] = { ...strike(++seed, .5, 0), strokes: [], reach: Math.min(.86, .45 + .035 * strain), age: -dt }
      laid[i] = -1
      struck[i] = true
    }
    if (!tense) tries = 0
    const burns = ([0, 1] as const).map(i => {
      const b = blows[i]
      b.age += dt
      const now = burning(b)
      if (now.stroke > laid[i]) {
        laid[i] = now.stroke
        if (now.stroke) again[i] = true
        else {
          // It lands: the letter that is struck swings, and small arcs run away from the contact.
          landed[i] = true
          jolt = Math.max(jolt, .6 * b.force)
          const letter = landing(setup, side, i)
          if (letter >= 0) knock(letter, 1.8 * b.force)
          spawn('ring', -1, -1, i, .3 + .15 * b.force, .9)
        }
      }
      return { ...now, seed: b.seed * 8 + Math.max(0, now.stroke), force: b.force }
    })
    return {
      ...t, setup, side, tense, take, age, light: Math.max(...burns.map(b => b.lamp)), gate, letters, struck, again, landed, born, matter, jolt, burns, leaving, rain: gone < 5 && !t.on,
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
