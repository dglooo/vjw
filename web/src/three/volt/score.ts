// АТЛЕТИКА ЗВУКА · DJ Разряд · the cutting room: charge, blow, a storm on every drum, release. The broken clock and
// the tension of ПОД КОЖЕЙ, as in РАЗРЯД; here with two ways for the current, a gate of letters, and what the drums do to them. Pure logic, no GL.
import type { FrameInput, ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import { cast, SHOTS, targets, type Contact, type Setup } from './shots'
import { deck, storm, type Shot } from './storm'
import { burning, LEADER, OUT, purse, REFUSED, strike } from './strike'
import { ARCS, STRIKES } from './tree'

const REST: readonly Setup[] = ['word', 'edge', 'low', 'row']
const HOLD: readonly Setup[] = ['whole', 'close', 'along', 'sheet', 'under']
const ALL = Array.from({ length: 13 }, (_, i) => i), LEFT = ALL.filter(i => ![3, 7, 12].includes(i)) // all letters, and those with a neighbour on the right
/** What the current does now on the metal: an arc over a gap, one that creeps along an edge, a ring round a contact. Letter -1: where strike `of`
 *  lands. `turn`: 0 it begins, 1… it jumps again in the same place. */
export interface Born { slot: number; kind: 'gap' | 'creep' | 'ring'; letter: number; other: number; of: number; hue: 0 | 1; seed: number; turn: number }
interface Arc extends Born { age: number; life: number; force: number; again: number }

export function score(tile = false) {
  const broken = clock(tile)
  let seed = 4, dice = 7 // both picked by eye
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647
  let last = NaN, setup: Setup = 'word', take = 0, side = 1, strain = 0, on = false, gate = 0, slide = 0
  let kick = 0, snare = 0, hat = 0, still = false, hit = 9, weight = NaN, gone = 9, age = 9, jolt = 0, matter = 0, stiff = 0, pull = 0, load = 0, next = 0, turn = 0, beats = 0, drizzle = 0
  const letters = new Float32Array(4 * 13), speed = new Float32Array(2 * 13)
  const blows = Array.from({ length: STRIKES }, () => ({ ...OUT, laid: 9, hue: 0 as 0 | 1, way: [] as readonly Contact[] })), weather = storm(1), letter = deck(rand), metal = deck(rand) // `laid`: which stroke of it is drawn, -1 the leader, -2 nothing yet
  const arcs: Arc[] = Array.from({ length: ARCS }, (_, i) => ({ slot: i + STRIKES, age: 9, life: 0, kind: 'creep', force: 0, of: 0, hue: 0, letter: 0, other: 0, seed: 0, turn: 0, again: 9 }))
  const lit = purse(), knock = (letter: number, force: number) => { speed[2 * letter] += force; speed[2 * letter + 1] -= .22 * Math.abs(force) }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop, budget?: FrameInput['flashBudget']) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * (sync.bpm || 174) / 60, born: Born[] = [], [landed, struck, again] = [0, 1, 2].map(() => blows.map(() => false))
    last = time
    const spawn = (kind: Born['kind'], letter: number, other: number, hue: 0 | 1, life: number, force: number, of = 0) => {
      const slot = next++ % ARCS, one: Arc = { slot: slot + STRIKES, age: 0, life, kind, force, of, hue, letter, other, seed: Math.floor(rand() * 9999), turn: 0, again: .04 + .05 * rand() }
      arcs[slot] = one
      born.push(one)
    }
    const hue = (i: number) => i > 7 ? +(rand() < .5) as 0 | 1 : i > 3 ? 1 : 0, creep = (force: number) => { const i = metal(ALL); spawn('creep', i, -1, hue(i), .16 + .14 * rand(), force) }
    const gap = (life: number, force: number) => { const i = metal(LEFT); spawn('gap', i, i + 1, hue(i), life, force) }
    /** `paid`: its light may fall on the whole picture. The others light what is close to them. */
    const send = (s: Shot, paid: boolean) => {
      const i = turn++ % STRIKES
      blows[i] = { ...strike(++seed, s.force, SHOTS[setup].peak * s.force * (paid ? 1 : REFUSED), s.kind === 'chain' ? 2.6 * LEADER : LEADER), age: -s.late - dt, laid: -2, hue: s.kind === 'man' || s.kind === 'far' ? 0 : s.kind === 'chain' ? 1 : +(rand() < .6) as 0 | 1, way: cast(s, targets(setup, side), letter, rand) }
    }
    if (t.reset) {
      gate = p.uOpen > .5 ? 1 : 0
      slide = jolt = stiff = pull = load = 0
      gone = age = 9
      letters.fill(0)
      speed.fill(0)
      for (const a of arcs) a.age = 9
    }
    const leaving = !t.on && p.uOpen > 0
    if (on && !t.on) gone = 0
    on = t.on
    const tense = t.tense && gone >= 5 && !p.uOpen, was = strain > 0
    let drop = false
    if (t.cut || t.reset || tense !== was) {
      take++
      for (const b of blows) b.age = b.laid = 9 // another lens: what burned was in the old picture
      if (t.on) {
        setup = HOLD[t.phrase % HOLD.length]
        side = Math.floor(t.phrase / HOLD.length) % 2 ? -1 : 1
        drop = t.burst
        age = -dt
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
        for (const k of [i, (i + 5) % 13, (i + 9) % 13]) spawn('ring', k, -1, k > 3 && k < 8 ? 1 : 0, .3, .6 * v.force)
      } else if (tense) for (let k = 0; k < 13; k++) knock(k, .2 * v.force * (k % 2 ? 1 : -1))
    }
    // The strikes. The drop has paid for its light; later the first strike of a volley asks for it.
    const shots = weather({ dt, beats: step, on: t.on, drop, tense, kick: heard || heavy || t.cut, snare: clap, hat: v.hats >= .5 && hat < .5 }), paid = shots.length > 0 && shots[0].force > .7 && lit(budget, drop)
    for (const s of shots) send({ ...s, force: s.force * Math.min(1.1, v.force) }, paid && s.force > .7 && s.late < (drop ? .3 : .1))
    // Snare: an arc jumps from letter to letter, and then nothing moves but the lens.
    if (t.still && !still && !tense) {
      for (let n = 0; n < 3; n++) gap(t.on ? .3 : .5, .85)
    }
    still = t.still
    if (v.hats >= .5 && hat < .5) for (let n = 0; n < 3; n++) creep(.6)
    hat = v.hats
    // The metal is never still: arcs over the gaps and along the edges, more of them with the bass and in a build.
    if (t.reset) drizzle = 0
    else for (drizzle += dt * (6 + 6 * p.uPressure + 14 * load + (t.on ? 6 : 0)); drizzle >= 1; drizzle--) if (rand() < .5) gap(.16 + .2 * rand(), .7); else creep(.6)
    // The build charges the letters: small arcs come faster, the dust stands up, the gate shivers.
    load += (t.on ? 0 : smooth(v.build / .45) - load) * (1 - Math.exp(-dt * 1.5))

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

    const burns = blows.map((b, i) => {
      b.age += dt
      const now = burning(b)
      if (b.age >= 0 && now.stroke > b.laid) {
        if (b.laid < -1) struck[i] = true
        b.laid = now.stroke
        if (now.stroke > 0) again[i] = true
        else if (!now.stroke) {
          // It lands: the letters that are struck swing, and small arcs run away from the first contact.
          landed[i] = true
          jolt = Math.max(jolt, .6 * b.force ** 3)
          for (const c of b.way) if (Array.isArray(c) && !c[3]) knock(c[0], (b.force > .7 ? 1.8 : .5) * b.force * (rand() < .5 ? -1 : 1))
          if (b.way.slice(1).some(c => Array.isArray(c) || c === 'dj')) spawn('ring', -1, -1, b.hue, .2 + .15 * b.force, .9, i)
        }
      }
      return { ...now, seed: b.seed * 8 + Math.max(0, now.stroke), force: b.force, way: b.way, hue: b.hue }
    })
    return {
      ...t, setup, side, tense, take, age, light: Math.max(...burns.map(b => b.lamp)), gate, letters, struck, again, landed, born, matter, jolt, burns, leaving, rain: gone < 5 && !t.on,
      arcs: arcs.map(a => {
        const k = a.age / Math.max(.01, a.life), fade = Math.max(0, 1 - Math.max(0, k - .55) / .45)
        // A ring runs outwards and is gone; an arc over a gap stands; one that creeps feels its way.
        return a.kind === 'gap' ? { light: k < 1 ? a.force * fade : 0, front: Math.min(1.05, a.age / .03), tail: 0, hue: a.hue } : { light: k < 1 ? a.force * fade : 0, front: Math.min(1.05, k * 1.7), tail: Math.max(0, 1.5 * k - .5), hue: a.hue }
      }),
      pair: Math.floor(t.phrase / 2) % 2, // the two colours hold for two phrases
      stiff: Math.min(1.2, Math.max(0, .12 + stiff + (t.on ? .25 : .75 * load + (tense ? .3 * smooth(strain / 4) : 0)))), load,
      breath: (.2 + 1.1 * p.uPressure) * (t.on ? .8 : 1), cold: t.on ? .7 : tense ? 1 - .5 * smooth(strain / 5) : 1, fill: t.on ? .95 : tense ? 1 - .45 * smooth(strain / 5) : 1,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
