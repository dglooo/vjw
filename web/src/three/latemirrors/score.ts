// ОПОЗДАВШИЕ ЗЕРКАЛА · the cutting room: weight on the mirrors, a moment that is held, a room that empties, the break, and how he drifts apart again. The broken clock of ПОД КОЖЕЙ. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import { hash } from './shatter'
import { MOST, place, type Place, type Setup } from './shots'

const REST: readonly Setup[] = ['hero', 'near', 'hero', 'shore']
const HOLD: readonly Setup[] = ['burst', 'hall', 'wheel', 'giant', 'below', 'hero']
const MEND = 7 // beats from the release until the last mirror is whole again
const LIMIT = 6.2 // s in which a build empties the room: by the clock, the tempo is often misread there
/** Seconds of him that the tape holds, and no mirror is later than that. */
export const SPAN = 1.95
export const RINGS = 6
const FREE = -.22 // where the storm begins, looked at: he stands free between two large splinters
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
/** Most of the way in the first bars: nobody knows how long a build will last. */
const nearer = (time: number) => 1 - (1 - Math.min(1, time / LIMIT)) ** 1.5
/** The order in which the mirrors go empty: the far ones first, the red one never. */
const order = (p: Place) => {
  const far = p.mirrors.map((m, k) => ({ k, m })).filter(({ m }) => !m.empty && !m.red).sort((a, b) => a.m.z - b.m.z), rank = new Float32Array(MOST).fill(9)
  far.forEach(({ k }, i) => { rank[k] = (i + .6) / far.length })
  return rank
}

export function score(tile = false) {
  const broken = clock(tile), F = () => new Float32Array(MOST)
  const turn = F(), speed = F(), goal = F(), due = F(), late = F(), hold = F(), shown = F(), crack = F(), torn = F(), away = F(), lit = F(), rings = new Float32Array(4 * RINGS)
  let last = NaN, setup: Setup = 'hero', spot = place('hero'), rank = order(spot), on = false, after = false, gone = 99, strain = 0, loose = 9, seed = 0
  let kick = 0, snare = 0, hat = 0, weight = NaN, since = 9, blows = 0, struck = 0, held = 0, jolt = 0, low = 0, run = 0, haste = 0, spark = 0, swirl = 0, whirl = 0, hang = 0, birth = 9, wheel = 0, wheelTo = 0, wheelV = 0, slot = 0, sim = 0

  function ring(x: number, z: number, force: number) {
    slot = (slot + 1) % RINGS
    rings.set([x, z, 0, force], 4 * slot)
  }
  function enter(to: Setup) {
    const same = !on && !after && place(to).mirrors === spot.mirrors
    if (after && setup !== 'burst') swirl = FREE
    setup = to
    spot = place(to)
    seed++
    blows = 0
    if (same) return // another look at the same mirrors: what they do goes on
    rank = order(spot)
    for (const a of [turn, speed, goal, hold, lit, away, late, due]) a.fill(0)
    wheel = wheelTo = wheelV = 0
    birth = since = 0
    spot.mirrors.forEach((m, k) => {
      crack[k] = torn[k] = to === 'burst' ? 0 : m.crack ?? 0
      shown[k] = +!m.empty
      if (after) away[k] = 1
      else if (to !== 'burst') late[k] = m.late
    })
    if (to === 'burst') {
      whirl = .6
      swirl = FREE
    }
  }
  /** The blow: the mirrors of this phrase swing on their feet, in the hold one of them breaks further. */
  function strike(force: number, phrase: number) {
    struck++
    jolt = force
    since = 0
    if (setup === 'burst') {
      whirl = (blows++ ? 2.1 : 4.6) * force // the first weight carries the largest one right across him
      return ring(0, 0, force)
    }
    const group = spot.groups[(on ? blows : phrase) % spot.groups.length], big = on ? .34 : .15
    group.forEach((k, i) => { due[k] = .001 + (group.length > 4 ? .035 * (k >> 1) : .02 * i) })
    for (const k of group) speed[k] = 0
    group.forEach(k => { goal[k] = (goal[k] > .01 ? -.35 : 1) * big * force * (.8 + .4 * hash(struck + k)) * (k % 2 ? -1 : 1) })
    group.slice(0, 2).forEach(k => ring(spot.mirrors[k].x, spot.mirrors[k].z + .1, force))
    if (setup === 'wheel') wheelTo += 2 * Math.PI / 10 * (blows % 4 === 3 ? -1 : 1)
    if (on) {
      const k = setup === 'giant' ? 0 : group[blows % group.length]
      torn[k] = Math.min(1.3, torn[k] + (setup === 'giant' ? .24 : .5) * force)
      if (setup === 'below') ring(1.6 * (hash(struck) - .5), .9, .6 * force)
    }
    blows++
  }

  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * (sync.bpm || 174) / 60
    last = time
    if (t.reset) {
      gone = 99
      after = false
      low = jolt = spark = haste = whirl = 0
      rings.fill(0)
    }
    if (on && !t.on) {
      gone = 0
      after = true
    }
    on = t.on
    gone += step
    // The signal of a build often breaks off for a bar, and a hand is never exactly on the beat: the room stays empty for two bars more.
    loose = t.reset ? 9 : t.tense ? 0 : loose + step
    const healing = gone < MEND && !on, tense = (t.tense || (setup === 'press' && loose < 8)) && !healing && !p.uOpen
    if (on || tense || (t.cut && !healing)) after = false
    const scene: Setup = on ? HOLD[t.phrase % HOLD.length] : after ? 'mend' : tense ? 'press' : REST[t.phrase % REST.length]
    if (scene !== setup || t.reset || (on && t.burst) || (after && gone === step)) enter(scene)
    // The signal of a build comes in pieces: when it stops he comes back into one mirror after the other, and the next piece goes on from there.
    strain = on || after || t.reset ? 0 : tense ? strain + dt : Math.max(0, Math.min(LIMIT, strain) - dt)
    const near = nearer(strain), hush = tense ? smooth((near - .9) / .08) : 0 // one still moment before it all comes down
    const pace = dt * v.pace, hangs = setup === 'burst' && t.still, d = pace * (1 - hush) * (hangs ? .05 : 1)
    hang = setup === 'burst' ? hang + (hangs ? pace : 0) : 0 // time stands: the splinters only turn, and the lens goes in
    sim += d
    birth += d

    const drum = v.kick >= .45 && kick < .45, heavy = t.weight !== weight, clap = v.snare >= .45 && snare < .45, tick = v.hats >= .5 && hat < .5
    kick = v.kick
    snare = v.snare
    hat = v.hats
    weight = t.weight
    since += step
    if (!healing && !hush && (drum || heavy) && (since > 1.4 || (on && drum && since > .8)) && !(setup === 'burst' && birth < .55)) strike(v.force * (drum ? 1 : .65) * (tense ? .5 : 1), t.phrase)
    // The snare: one mirror keeps its moment while everything else goes on.
    if (clap && !healing && !tense && setup !== 'burst') {
      const can = spot.mirrors.flatMap((m, k) => m.empty || late[k] > 1.3 || m.spread ? [] : [k])
      if (can.length) {
        const k = can[held++ % can.length]
        hold[k] = 1.7
        lit[k] = 1
      }
    }
    if (tick) haste = spark = tense ? 1 - near : 1

    spot.mirrors.forEach((m, k) => {
      if (after) away[k] = 1 - smooth((gone - .2 - 4.2 * k / spot.mirrors.length) / 2.6)
      else if (setup === 'burst') away[k] = 1 - Math.exp(-22 * (birth + .014))
      // The weight of the glass.
      const slices = Math.max(1, Math.ceil(d * 240))
      due[k] = Math.max(0, due[k] - d)
      if (!due[k]) for (let s = 0; s < slices; s++) {
        speed[k] -= (58 * (turn[k] - goal[k]) + 7.5 * speed[k]) * d / slices
        turn[k] += speed[k] * d / slices
      }
      if (!on) torn[k] += ((m.crack ?? 0) - torn[k]) * (1 - Math.exp(-dt * .8))
      crack[k] += (torn[k] - crack[k]) * (1 - Math.exp(-d * 24))
      // Seconds behind. A held mirror falls back as fast as time passes, then he hurries after himself. After the break they drift apart one by one.
      if (hold[k] > 0 || (m.red && hush && tense)) late[k] = Math.min(SPAN, late[k] + dt)
      else if (setup === 'burst' || away[k] > .02) late[k] = 0
      else late[k] = late[k] > m.late ? Math.max(m.late, late[k] - 2.2 * dt) : Math.min(m.late, late[k] + .6 * dt)
      hold[k] = Math.max(0, hold[k] - step)
      lit[k] *= Math.exp(-dt * (hold[k] ? 1 : 7))
      const there = +(!m.empty && near * 1.12 <= rank[k])
      shown[k] = clamp(shown[k] + Math.sign(there - shown[k]) * dt * (there ? 1.6 : 3), Math.min(there, shown[k]), Math.max(there, shown[k]))
    })
    for (let i = 0; i < 24; i++) { // the wheel turns like the hand of a clock
      wheelV -= (90 * (wheel - wheelTo) + 13 * wheelV) * d / 24
      wheel += wheelV * d / 24
    }
    whirl *= Math.exp(-d * 6)
    swirl += d * (.1 + whirl) * (after ? .3 : 1) + (hangs ? .14 * pace : 0)
    haste *= Math.exp(-dt * 6)
    spark *= Math.exp(-dt * 7)
    jolt *= Math.exp(-dt * 6)
    run += d * (.22 + 1.5 * haste)
    low += (v.bass - low) * (1 - Math.exp(-dt * 5))
    for (let i = 0; i < RINGS; i++) rings[4 * i + 2] += d

    const calm = 1 - .55 * (tense ? smooth(near) : 0), storm = setup === 'burst' ? 1 : after ? away[MOST > 6 ? 6 : 0] : 0
    return {
      cut: t.cut, reset: t.reset, burst: t.burst, on, tense, healing, setup, place: spot, seed, struck, sim, step: d, near: tense ? near + .03 * Math.max(0, strain - LIMIT) : 0, hush, orbit: t.orbit,
      u: after ? smooth(gone / MEND) : t.u + 1.1 * smooth(hang / .75),
      turn, late, shown, crack, away, lit, rings, swirl, wheel, run, spark, jolt, storm,
      beam: spot.beam * calm * (.8 + .55 * low) * (on ? 1.6 : 1), back: calm * (on ? 1.75 + .9 * storm : 1.15), halo: on ? spot.halo * (1.3 + .3 * low + (storm ? 1.6 * Math.exp(-1.4 * birth) : 0)) : spot.halo * calm, mist: calm * (.7 + .8 * low), long: 1 + 1.3 * low,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
