// ЧУЖАЯ ТЕНЬ · the cutting room. The broken beat of ШОРОХ, and what it does to stones and to the shadows that are not theirs. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import type { Hit } from './pieces'
import { DISC, SPIRAL, SQUARE, STAIRS, STAR } from './forms'
import { casters, shoot, type Setup } from './shots'

// Every order was picked by eye. The drop has a shot of its own. The hold after it has an odd length: the second time round light and dark
// have traded places in every shot.
const REST: readonly Setup[] = ['hero', 'stairs', 'above', 'hero', 'giant']
const HOLD: readonly Setup[] = ['giant', 'inside', 'above', 'stairs', 'hall']
const phraseOf = (n: number): Setup => n ? HOLD[(n - 1) % HOLD.length] : 'burst'
/** Which bodies are there to fall. */
const CAST: Record<Setup, readonly number[]> = { hero: [0, 2, 1], stairs: [1, 2], above: [2, 0, 1], giant: [1], last: [0], burst: [], spike: [], inside: [], hall: [] }
const FREEZE = .86 // beats, as long as ШОРОХ holds its breath: the lens glides on
const LIFT = 1.2, LOW = .8, DROP = .17 // how high a body is hauled up, how far under its place it stops, and the share of the two beats it needs to come down
const SLAM = .13, TOPPLE = .4 // s until a shadow stands, s until it lies again
const LYING = 2.4, HOME = 7 // beats after the release: until the cut to the empty hall, until everything is back
const PLATES = 5
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const glided = (x: number) => { const q = clamp(x, 0, FREEZE); return q / 2 - Math.sin(2 * Math.PI * q / FREEZE) * FREEZE / (4 * Math.PI) }
/** The height of a stone over its lowest place: hauled up slowly, it hangs, then it comes down like tons and is there on the beat. */
export const hoist = (w: number) => w > 1 - DROP ? 1 - ((w - 1 + DROP) / DROP) ** 2 : smooth((w - .1) / .55)

/** Where a shadow of this form wants to be after its n-th leap. The spiral winds, the stairs climb, the star ticks round. */
function will(form: number, n: number, wind: number) {
  switch (form) {
    case SPIRAL: return { turn: [0, -.75, .6, -.4][n % 4] - .3 * Math.sin(2 * wind), step: [0, 1.4, -.9, .4][n % 4], size: 1 }
    case STAIRS: return { turn: 0, step: [0, 2, 4, 1][n % 4], size: 1 }
    case STAR: return { turn: 1.05 * n + .6 * wind, step: 0, size: [1, 1.25, .9, 1.12][n % 4] }
    case SQUARE: return { turn: .52 * n + .5 * wind, step: 0, size: [1, 1.12, .92, 1.05][n % 4] }
    case DISC: return { turn: 0, step: [0, 1.6, -1.1, .7][n % 4], size: [1, 1, 1.08, .92][n % 4] }
    default: return { turn: form > 5 ? 0 : [0, .3, -.22, .14][n % 4], step: 0, size: 1 }
  }
}
/** One shadow: its form and the last one, how far the change is, its turn, how many places it went, its size, how high its solid hangs. */
export interface Shade { from: number; to: number; mix: number; turn: number; step: number; size: number; lift: number; on: number }
/** A blow against the floor: which stone or which black body fell, s since then, how hard. */
export interface Blow { kind: 'body' | 'giant'; i: number; since: number; force: number }

export function score() {
  const broken = clock(), shades: Shade[] = Array.from({ length: PLATES }, () => ({ from: -1, to: -1, mix: 1, turn: 0, step: 0, size: 1, lift: 0, on: 1 }))
  const leaps = new Int32Array(PLATES), blows: Blow[] = [], up = [0, 0, 0], drop = [0, 0, 0], grip = [0, 0, 0], crush = [-1, -1, -1], stood = [9, 9, 9]
  let last = NaN, weight = NaN, setup: Setup = REST[0], shot = 0, cuts = -1, orbit = 0, side = 1, glide = 9, still = false
  let on = false, near = false, wait = 0, lull = 0, gone = 99, shut = 0, act = 0, takes = 0, force = 0, kicked = 9, hung = 0, high = 0, wind = 0, turned = 0, turnedTo = 0
  let low = 0, usual = 0, tick = 0, ticked = 9, swap = 0, first = 0, rubble = 0
  const blow = (kind: Blow['kind'], i: number, power: number) => { blows.unshift({ kind, i, since: 0, force: power }); blows.length = Math.min(blows.length, 4) }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    on = t.on
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || on) near = !on && v.build > (near ? .14 : .28)
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    gone = released ? 0 : gone + step
    const back = !on && gone < HOME, tense = (sign || wait > 0 && lull < 8) && !on && !t.reset && !back, waited = wait > 0 && !tense
    wait = tense ? wait + +sign * step : 0
    const next = tense ? 'last' : on ? phraseOf(t.phrase) : back ? gone > LYING ? 'hero' : setup : t.cut && shot > 3 || waited || t.reset ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (t.reset) {
      takes = cuts = 0
      gone = 99
      shut = 0
      blows.length = 0
    }
    if (released) first = 0
    if (cut) {
      setup = t.reset ? REST[0] : next
      shot = orbit = 0
      side = -side
      cuts = t.burst || back ? 0 : t.reset ? 0 : cuts + 1
      if (!on) act = takes
      if (on) {
        swap = t.phrase % 2
        first = weight
        // The drop: they stand up one after another. Later one of them only just made it when the shot begins.
        for (let i = 0; i < 3; i++) { up[i] = t.burst ? 0 : 1; stood[i] = t.burst ? -1 : 9; crush[i] = t.burst ? -1 : 6 }
        stood[0] = 0
        rubble = +(setup === 'burst')
      } else rubble = +back
      for (const s of shades) { s.from = s.to = -1; s.mix = 1; s.turn = s.step = s.lift = 0; s.size = 1; s.on = 1 }
      leaps.fill(0)
    }
    shot += step

    // Beats 1 and 3. The stone that is falling arrives just now, and its shadow is somewhere else.
    const kick = Math.min(...t.kicks)
    if (kick < kicked) force = 1
    kicked = kick
    force *= Math.exp(-step / 5)
    const stands = on || back && gone <= LYING, plates = casters(setup, stands, swap), bodies = shoot(setup).bodies
    const cast = CAST[setup], who = on || back ? -1 : cast[(act + Math.floor(shot / 8)) % cast.length], w = clamp(t.beat / 2 - Math.floor(t.beat / 2 + 1e-6), 0, 1)
    if (struck && !t.reset) {
      if (who >= 0 && high > .3 && !cut) blow('body', who, high)
      high = 0
      if (on && !cut) {
        const i = weight - first
        if (setup === 'burst' && i > 0 && i < 3 && stood[i] < 0) stood[i] = 0
        turned++
      }
      // The stone that lands sends its own shadow off, and one more goes with it.
      if (!cut) leaps.forEach((_, j) => { const own = plates[j]?.own ?? j; if (own === (who >= 0 ? who : weight % 3) || (weight + own) % 3 === 0) leaps[j]++ })
    }
    const heavy = Math.min(1, force * 1.4) * v.force
    hung = who >= 0 && !tense ? hoist(w) * heavy : 0
    high = Math.max(high, hung) // it lands as hard as it was hauled up
    // A stone hangs, a shadow that stood up does not wait: up in a few frames, and when it is let go it topples all the way.
    for (let i = 0; i < 3; i++) {
      const was = up[i]
      if (on && stood[i] >= 0) {
        stood[i] += cut ? 0 : dt
        up[i] = i || t.phrase ? Math.min(1, (stood[i] / SLAM) ** 1.7) : Math.min(1, .34 + .66 * (stood[i] / SLAM) ** 1.7)
        if (t.phrase && !i) up[i] = Math.max(.4, up[i])
        if (up[i] >= .4 && crush[i] < 0) crush[i] = 0
        if (up[i] >= 1 && was < 1 && !cut) blow('giant', i, 1)
      } else if (back) {
        const late = (gone - (gone > LYING ? LYING + .5 + .9 * i : .1 + .4 * i)) * spb
        up[i] = late < 0 ? gone > LYING ? 1 : was : Math.max(0, 1 - (late / TOPPLE) ** 2)
        if (up[i] <= 0 && was > 0) blow('giant', i, .8)
      } else up[i] = 0
      // What it hit flies apart, hangs, and drops by another storey on every weight.
      if (crush[i] >= 0) crush[i] += dt * v.pace * (crush[i] < .16 ? 1.5 : .22 + 2.3 * Math.exp(-w * 2 * spb / .075))
    }
    for (const b of blows) b.since += b.since || !cut ? dt : 0

    if (t.tick !== tick) ticked = 0
    tick = t.tick
    ticked += dt
    hung = who >= 0 ? hung : 0
    // Tension closes the hall, a held breath does it faster. Nobody knows how long it lasts: after sixteen beats the light comes back every
    // eight and goes again, and when the sign was a false one it simply comes back.
    const goal = sign && tense ? wait > 16 && wait % 8 < 1.5 ? .35 : 1 : 0
    shut += (goal - shut) * (1 - Math.exp(-step / (goal < shut ? .9 : t.hush > .5 ? 2.6 : 4.4)))
    if (on || cut && !tense) shut = 0
    low += (v.bass - low) * (1 - Math.exp(-dt * 4))
    usual += (v.bass - usual) * (1 - Math.exp(-dt / 6))
    const sunk = clamp(10 * (low - usual), -2, 5.5) + 7 * shut

    for (let i = 0; i < 3; i++) {
      grip[i] += (+(i === who) - grip[i]) * (cut ? 1 : 1 - Math.exp(-dt * 5)) // every eight beats it is the turn of another one
      drop[i] = tense ? i ? 0 : 2.4 * (1 - shut) + .5 * hoist(w) * force * (1 - shut) : grip[i] * (hung * LIFT - LOW * heavy) + .07 * Math.sin(time * .8 + 2.1 * i)
    }
    // A snare stops every shadow where it is. The stone and the lens go on, and then the shadow is there again at once.
    if (t.still && !still) glide = 0
    still = t.still
    const held = still && !cut && !tense, k = held ? 0 : 1 - Math.exp(-dt * 25)
    wind += dt * v.pace * (.05 + .12 * t.pressure)
    shades.forEach((s, j) => {
      const plate = plates[j]
      if (!plate) return
      const n = leaps[j], want = will(plate.form, n, wind), form = n % 4 === 3 && plate.form < 3 && !tense ? (plate.form === SPIRAL ? STAR : SPIRAL) : plate.form // now and then it is another shape altogether
      if (s.to < 0) Object.assign(s, { from: form, to: form, mix: 1, ...want })
      s.on = back && j < 3 && gone > LYING ? +(up[j] <= 0) : 1 // a shadow is there again as soon as its solid has sunk
      if (held) return
      if (form !== s.to) { s.from = s.to; s.to = form; s.mix = 0 }
      s.mix += (1 - s.mix) * k
      s.turn += (want.turn - s.turn) * k
      s.step += (want.step - s.step) * k
      s.size += (want.size - s.size) * k
      s.lift += ((who >= 0 && plate.own === who ? drop[who] * (bodies[who].fall ?? 1) : 0) - s.lift) * k
    })
    turnedTo += (turned * .55 + wind - turnedTo) * k
    const g = glided(glide), home = back ? smooth((gone - LYING - .3) / (HOME - LYING - .8)) : 1
    glide += step
    orbit += (1 - shut) * (side * dt * (on ? .055 : .04) + side * (on ? 1.5 : .95) * spb * (glided(glide) - g))
    const hits: (Hit | undefined)[] = crush.map((since, i) => rubble && (on || back) ? { since: on ? since : i ? 4 : .07, home: on ? 0 : home, push: [[1.3, 1, -.2], [.4, 1, .5], [-.7, .9, -.3]][i] as [number, number, number] } : undefined)
    return {
      ...t, tense, cut, setup, view: (on && !t.phrase && weight - first > 1 ? 'spike' : setup) as Setup, orbit, flip: cuts % 2 > 0, u: Math.min(1, shot / 8), back, held, swap: stands ? swap : 0, stands,
      soak: back && gone > LYING ? up : null, up, drop, hits, shades, blows, wind: turnedTo, sunk, shut, grow: 2.6 * shut ** 1.8, thin: 1 - .94 * smooth(shut), tick, ticked, who,
      jolt: blows.reduce((a, b) => a + b.force * Math.exp(-b.since * 15) * Math.cos(b.since * 62), 0) * +(blows.length > 0),
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
