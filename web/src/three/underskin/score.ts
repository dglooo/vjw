// ПОД КОЖЕЙ · the cutting room. Who presses where and when, broken time, tension, the tear. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { SLOTS, type Kind, type Part } from './body'
import { GESTURES, hands, hang, seize } from './knots'
import type { Setup } from './shots'

export type Drive = ReturnType<ReturnType<typeof pelagiaMotion>>
export interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number }
/** A press: the part, where (m from the middle of the shot), its size, its turn, how far it comes out. */
type Act = readonly [kind: Kind, x: number, y: number, size: number, roll: number, z: number]
interface Phrase { setup: Setup; beats: number; hot: readonly [number, number]; acts: readonly Act[] }

// Every pairing was picked by eye. An odd number of phrases, so each round is the mirror image of the last one.
const REST: readonly Phrase[] = [
  { setup: 'frontal', beats: 8, hot: [0, 6.1], acts: [['palm', 0, 0, 2.6, .2, 2.5], ['elbow', 1.6, .3, 2, .1, 2.8], ['claw', -1.6, .2, 2.7, -.3, 2.8], ['palm', .9, -.3, 2.9, -.45, 2.9]] },
  { setup: 'macro', beats: 8, hot: [1.2, 6.6], acts: [['claw', 0, -1.6, 2.6, 0, 1.2], ['claw', .7, -1.5, 2.6, .35, 1.35], ['palm', -.4, -1.3, 2.6, -.2, 1.2], ['claw', .2, -1.8, 2.8, .15, 1.45]] },
  { setup: 'long', beats: 8, hot: [0, 6], acts: [['back', 0, 0, 2.5, .12, 1.8], ['palm', -4.2, .7, 2.5, .3, 2.4], ['knee', 3.4, -.6, 2.1, -.2, 2.6], ['palm', 1.8, .6, 2.9, -.25, 2.8]] },
  { setup: 'below', beats: 8, hot: [.4, 6.3], acts: [['palm', 0, 0, 2.8, .2, 2.5], ['knee', -1.5, -.4, 2.1, .3, 2.7], ['palm', 1.2, .4, 2.7, -.4, 2.7], ['elbow', -.4, .2, 2.1, .2, 2.9]] },
  { setup: 'graze', beats: 8, hot: [1.2, 6], acts: [['claw', 0, 0, 2.6, -.3, 2.6], ['back', 0, 0, 2.4, -.25, 1.7], ['palm', .6, .2, 2.7, .3, 2.6], ['claw', -.8, .1, 2.8, .1, 2.9]] },
  { setup: 'frontal', beats: 8, hot: [-.6, 6], acts: [['back', 0, 0, 2.5, -.14, 1.9], ['claw', 2.2, .6, 2.6, .4, 2.6], ['back', -.3, .1, 2.6, .2, 2.1], ['elbow', -1.6, .2, 2.1, -.2, 2.9]] },
  { setup: 'macro', beats: 8, hot: [-1.4, 5.8], acts: [['palm', 0, -1.2, 2.6, .25, 1.3], ['claw', -.5, -1.7, 2.7, -.2, 1.35], ['claw', .4, -1.5, 2.6, .3, 1.45], ['palm', .3, -1.3, 2.8, 0, 1.3]] },
]
/** Hands of the build-up in the order of their arrival. */
const CROWD: readonly Act[] = [
  ['palm', .2, -.1, 2.5, .12, 1], ['claw', -4.6, .9, 2.1, .4, .95], ['palm', 4.5, .9, 2.1, -.3, .95], ['claw', -2.7, -1.5, 1.8, .9, .8],
  ['palm', 2.4, 3, 1.8, -2.8, .85], ['claw', 3.2, -1.7, 1.8, -.8, .8], ['palm', -2.2, 3, 1.8, 2.9, .85], ['claw', 6.6, -.9, 1.7, -.6, .75],
]
const HOLD: readonly { setup: Setup; moves: readonly number[] }[] = [
  { setup: 'open', moves: [0, 1, 2, 0] }, { setup: 'near', moves: [2, 1, 4, 0] }, { setup: 'wrap', moves: [4, 3, 2, 0] }, { setup: 'under', moves: [0, 4, 3, 2] },
  { setup: 'sail', moves: [1, 2, 0, 3] }, { setup: 'wrap', moves: [5, 2, 4, 0] }, { setup: 'near', moves: [0, 2, 4, 1] },
]
const HANG = .15, FREEZE = .86, GAP = 1.4, BREATH = 9 // sim s per s, beats, beats, beats
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
interface Slot { part?: Part; id: number; z: number; grip: number; live: number; taps: Float32Array; to: number; age: number; from: number; out: boolean }

export function score(tile = false) {
  let last = NaN, beat = 0, shift = 0, weight = 0, first = 0, phrase = 0, opened = 0, id = 0
  let on = false, birth = 9, caught = 9, still = 9, hush = 0, kick = 0, snare = 0, hat = 0, tick = 0, slot = 0, count = 0
  let setup: Setup = 'frontal', side = 1, orbit = 0, turn = 1, shotBeat = 0, span = 8, sim = 0, since = 9, gust = 9, pressed = -9, roam = .6
  let low = 0, usual = 0, heard = .3, loose = -99, empty = 0, calm = 0, pulse = 0, grace = 0, crest = 0, spent = 0, tense = false, strain = 0, arrived = 0
  let hot: readonly [number, number] = REST[0].hot, acts = REST[0].acts, spot = [0, 6]
  let was = -1, now = 0, moves = HOLD[0].moves
  const slots: Slot[] = Array.from({ length: SLOTS }, () => ({ id: 0, z: -3, grip: 0, live: 0, taps: new Float32Array(5), to: -3, from: -3, age: 9, out: true }))
  const waves = new Float32Array(16), kicks = new Float32Array(4).fill(9), grips = hang(hands(), tile, 1)

  function cut(to: Setup, beats: number) {
    setup = to
    side = -side
    turn = -turn
    orbit = 0
    shotBeat = beat
    span = beats
    first = weight
  }
  function rest(n: number) {
    const p = REST[n % REST.length]
    cut(p.setup, p.beats)
    ;({ acts } = p)
    hot = [side * p.hot[0], p.hot[1]]
    count = 0
  }
  function enter(s: Slot, [kind, x, y, size, roll, z]: Act, from = -.7) {
    // A left hand after a right one.
    const hand = side * (id % 2 ? -1 : 1)
    s.part = { kind, x: hot[0] + side * x, y: hot[1] + y, size, roll: roll * side * hand, side: hand }
    s.id = ++id
    s.z = s.from = from
    s.to = z
    s.age = s.grip = 0
    s.live = id * 1.7
    s.out = false
  }
  function leave(s: Slot) {
    if (s.out || !s.part) return
    s.out = true
    s.from = s.z
    s.to = -1.2
    s.age = 0
  }
  function shock(x: number, y: number, force: number) {
    slot = (slot + 1) % 4
    waves.set([x, y, 0, force], 4 * slot)
    kicks[slot] = 0
  }
  function press(force: number) {
    leave(slots[1 + count % 2])
    const act = acts[count++ % acts.length], s = slots[1 + count % 2]
    enter(s, [...act.slice(0, 5), act[5] * force] as unknown as Act)
    spot = [s.part!.x, s.part!.y]
    shock(spot[0], spot[1], 52 * force)
    since = 0
    pressed = beat
  }

  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const raw = time - last, reset = !(raw >= 0 && raw <= .5) || !!hand?.reset
    const dt = reset ? 0 : raw, step = dt * clamp(sync.bpm || 174, 60, 240) / 60
    last = time
    let cutting = reset, burst = false, advance = 0
    beat += step
    if (sync.bpm && sync.confidence > .25) {
      // The weight sits on beats 1 and 3. A corrected grid pulls the clock, it never jumps.
      const e = sync.bar * 4 - shift - beat, wrapped = e - 2 * Math.round(e / 2)
      beat += clamp(wrapped * (1 - Math.exp(-dt * 6)), -.6 * step, .6 * step)
    }

    // The admitted reveal owns the tear. Its first rising frame is the downbeat, wherever the grid was.
    const rising = p.uOpen > opened && !on, falling = p.uOpen < opened && on
    opened = p.uOpen
    if (rising) {
      on = burst = cutting = true
      beat = 2 * Math.ceil(beat / 2 - .01)
      weight = beat / 2
      shift = ((Math.round(sync.bar * 4) % 2) + 2) % 2
      birth = since = 0
      still = gust = 9
      phrase = 0
      now = was = -1
      moves = HOLD[0].moves
      cut('open', 8)
      for (const s of slots) s.part = undefined
      waves.fill(0)
      tense = false
      advance = .1
    } else if (falling) {
      on = false
      caught = since = 0
      phrase = 0
      rest(0)
      cutting = true
      pressed = beat
    }
    const k = reset ? 0 : v.kick, sn = reset ? 0 : v.snare, h = reset ? 0 : v.hats, bass = reset ? 0 : v.bass
    // When the bass falls below its own average somebody holds his breath, for two bars at most (tuned on real drops for ШОРОХ).
    low += (bass - low) * (1 - Math.exp(-dt * 3))
    heard = Math.min(8, heard + dt)
    usual += (bass - usual) * (1 - Math.exp(-dt / heard))
    empty = low > .95 * usual || on ? 0 : empty > 0 || (low < .72 * usual && usual > .2 && calm > 24) ? empty + step : 0
    calm = empty ? 0 : calm + step
    // A riser counts from its first tenth for four bars, a longer one only near its top. Then the grace waits for the drop.
    crest = v.build < .04 ? 0 : Math.max(crest, v.build)
    spent = crest ? spent + (tense ? step : 0) : 0
    const riser = v.build > (spent > 16 ? (tense ? .2 : .3) : .1) && v.build > .55 * crest, want = (tense || beat - loose > 4) && (riser || (empty > .5 && empty < BREATH))
    const hit = k >= .45 && k - kick > .13, landed = tense && hit && low > (want ? 1.5 : 1) * usual && (want || grace < 1.5)
    if (landed) crest = 9 // the music has dropped: this riser is over. The drop itself may arrive half a second later.
    grace = on || (empty && !want) || (landed && !want) ? 0 : landed ? 3.5 : want ? 4 : Math.max(0, grace - step)
    const tight = grace > 0
    hush += (+tight - hush) * (1 - Math.exp(-dt * (on ? 40 : 8)))
    if (sn >= .5 && snare < .5 && !tight && birth > .5 && still > 1.8) still = 0
    if (h >= .5 && hat < .5) {
      tick++
      for (const s of slots) s.taps[(tick * 2 + s.id) % 5] = 1
    }
    kick = k
    snare = sn
    hat = h

    const w = Math.floor(beat / 2 + 1e-6), counted = Math.floor(beat * 2 + 1e-6), half = counted > pulse
    pulse = counted
    if (tight !== tense) {
      tense = tight
      cutting = true
      weight = w
      slots.forEach(leave)
      strain = arrived = 0
      if (tight) {
        cut('press', 64)
        hot = [0, 6.2]
        spot = [0, 6.2]
      } else {
        rest(++phrase)
        pressed = beat - 9
        spent = 99
        loose = beat // it has let go and needs a bar before it can gather again
      }
    } else if (w > weight && !reset) {
      weight = w
      if (!tight && (weight - first) * 2 >= span) {
        phrase++
        cutting = true
        if (on) {
          const next = HOLD[phrase % HOLD.length]
          cut(next.setup, 8)
          ;({ moves } = next)
        } else rest(phrase)
      }
      if (on && birth > .6) {
        // The wind throws the sheet into its next shape.
        was = now
        now = moves[(weight - first) % 4]
        since = 0
        slots[1].part = undefined
        const { body } = GESTURES[now]
        hot = [0, 6.4]
        if (body) enter(slots[1], [body, 0, 0, 2.7, .2, 1.5], -4.6)
      }
    }
    if (tight) {
      // One more pair of hands on every half beat. They all lean in, the cloth comes for the lens.
      strain += step
      const lean = 1.9 + .4 * smooth(strain / 7)
      if (half || !arrived) {
        // When all of them are there, each one lets go in turn and strikes again beside its last print.
        const i = arrived % CROWD.length, [part, x, y, size, turn, reach] = CROWD[i]
        enter(slots[i], [part, arrived & 8 ? x * .8 : x, arrived & 8 ? y * .6 : y, size, arrived & 8 ? -turn : turn, reach], -.4)
        since = 0
        arrived++
      }
      slots.forEach((s, i) => { if (!s.out) s.to = CROWD[i][5] * lean })
    } else if (!on && caught > .5) {
      // The kick throws a body into the sheet. Without a drum somebody still leans on it, on beats 1 and 3.
      if (hit && beat - pressed > GAP) press(v.force)
      else if (beat - pressed > 1.7 && beat % 2 < .3) press(.9 * v.force)
      else if (beat - pressed > 3) slots.slice(1, 3).forEach(leave)
      if (!slots[0].part || slots[0].out) enter(slots[0], ['knee', 0, 0, 3, 1.1, .3], -1)
      if (!slots[3].part || slots[3].out) enter(slots[3], ['claw', -3.9, 1.2, 2.1, .5, .55], -1)
    } else if (on && hit) {
      gust = 0
      shock(side * 3, 5, 30)
    }

    // Integrate the broken clock in fixed slices: the same picture at 30 and 60 frames a second.
    const freeze = on ? .45 : FREEZE, slices = Math.ceil(dt * 240 - 1e-6), d = slices ? dt / slices : 0, db = slices ? step / slices : 0
    for (let i = 0; i < slices; i++) {
      const frozen = still < freeze, was_ = still
      orbit = clamp(orbit + turn * d * (.05 + (frozen ? 1.5 * Math.sin(Math.PI * still / freeze) ** 2 : 0)), -1.1, 1.1)
      still += db
      // It held its breath at full stretch. Now it lets go, all at once.
      if (was_ < freeze && still >= freeze && on) gust = 0
      if (was_ < freeze && still >= freeze && !on && !tight) {
        slots.slice(1, 3).forEach(leave)
        since = 0
        shock(spot[0], spot[1], -34)
      }
      if (frozen && !tight) continue
      since += d
      gust += d
      birth += d
      caught += d
      const snap = smooth(since / .015) * (1 - smooth((since - .13) / .15)), blow = 1 - smooth((gust - .03) / .1)
      let rate = (on ? .4 : HANG) * (1 + p.uPressure) + (on ? 4.6 : 3.3) * snap + (on ? 1.8 * blow : 0)
      if (tight) rate = .4 + 1.6 * snap
      if (on && birth < .62) rate = birth < .1 ? 3.6 : 2.3 // it lingers for a moment right over the lens
      if (!on && caught < .5) rate = 3.8
      roam += d * (.16 + .8 * v.bass)
      for (const [j, s] of slots.entries()) {
        s.age += d
        s.live += d * 1.1
        const e = 1 - (1 - Math.min(1, s.age / (s.out ? .16 : .11))) ** 3
        if (tight && !s.out && s.age > .11) s.z += (s.to - s.z) * (1 - Math.exp(-d * 9))
        else s.z = s.from + (s.to - s.from) * e + (s.out || on || j % 3 === 0 ? 0 : .16 * Math.max(0, s.age - .11))
        if (!s.out) s.grip = smooth(s.age / .24)
        else if (s.age > .3) s.part = undefined
        for (let n = 0; n < 5; n++) s.taps[n] *= Math.exp(-d * 9)
      }
      advance += rate * d * v.pace
    }
    sim += advance
    for (let i = 0; i < 4; i++) {
      waves[4 * i + 2] += advance
      kicks[i] += dt
    }
    if (slots[0].part && !tight) {
      // Something large wanders sideways under the sheet, as far out as the bass is loud.
      slots[0].part = { ...slots[0].part, x: 5.2 * Math.sin(roam), y: 5.6 + .8 * Math.sin(roam * .7) }
      if (!slots[0].out) slots[0].to = -.4 + 1.1 * p.uPressure
    }
    const pull = 1 - (1 - Math.min(1, since / .17)) ** 3, body = on && !!slots[1].part
    // The body the cloth has closed around is gone after a beat. The sheet falls empty.
    if (body && !(still < freeze) && since > .5) slots[1].part = undefined
    const breath = 11 * p.uPressure * Math.sin(roam * 1.9), air = GESTURES[Math.max(0, now)].wind
    if (on) {
      if (now < 0) grips.knots.fill(0)
      else seize(grips, tile, was, now, pull, side, .55)
    } else hang(grips, tile, caught < 9 ? smooth(caught / .28) * .9 + .1 : 1, tight ? 1.8 * smooth(strain / 7) : 0)
    return {
      cut: cutting, reset, burst, on, tense, advance, sim, setup, side, orbit, hot, spot, beat, weight, phrase, birth, hush, narrow: hush * (.08 + .44 * smooth((strain - 1) / 7)),
      u: clamp((beat - shotBeat) / span, 0, 1), still: still < freeze, open: p.uOpen, flutter: p.uFlutter, pressure: p.uPressure,
      parts: slots, knots: grips.knots, ties: grips.ties, waves, kicks, gesture: now,
      wind: (birth < .62 && on ? [0, 15, 36, 7] : on ? [air[0] * side, air[1], air[2], air[3]] : [0, 0, breath, .5]) as [number, number, number, number],
      cling: on ? (body ? 12 : 0) : 22, heavy: on ? 7 : 9.8, damp: on ? .5 : 1.2, free: +(on && !body),
      light: on ? 1.1 + .12 * Math.exp(-3 * birth) : (.8 + .3 * p.uOpen) * (1 - .88 * hush), lamp: on ? 5.5 : 5.6 + hush * (3.6 - 4.2 * smooth(strain / 7.5)), exposure: hush * (.55 - .22 * smooth(strain / 7.5)), thin: on ? .17 : .1 * (1 - hush),
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
