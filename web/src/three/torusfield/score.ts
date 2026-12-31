// ТОР · the cutting room. The broken beat of ШОРОХ, and what it does to a field that never stops turning inside out. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { flight, shoot, type Setup } from './shots'

const REST: readonly Setup[] = ['hero', 'rim', 'hero', 'mouth', 'flank']
const HOLD: readonly Setup[] = ['wide', 'skim', 'down', 'giant', 'up'] // an odd number: every round is the mirror image of the last one
const FALL = 2 // bar halves the lens flies through the mouth
const TURN = .5, HOME = 6 // seconds a field needs to turn inside out; beats until the released one is back
/** How the axis stands on each weight of the hold. */
const LEAN: readonly number[] = [-.12, .5, -.62, .95, -.3, 1.35, .22, -.9]
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function score() {
  const broken = clock()
  let last = NaN, weight = NaN, setup: Setup = REST[0], shot = 0, cuts = -1, orbit = 0, side = 1, takes = 0
  let on = false, near = false, twice = false, wait = 0, lull = 0, gone = 99, born = 0, first = 0
  let flow = 0, shut = 0, turned = 9, grown = 1, small = 1, span = 4, bump = 0, thrown = 0, twist = 0, spin = 0, still = false, way = 1, kicked = 9, slot = 0, tick = 0, fresh = 0, hats = 0, lean = 0, jet = .5, drift = 0
  const rings = Array.from({ length: 4 }, () => ({ age: 9, force: 0 }))
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    on = t.on
    if (t.burst) {
      born = weight
      span = sync.bpm < 140 ? 2 : 4 // bar halves to a shot: about two and a half seconds at any tempo
    }
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || on) near = !on && v.build > (near ? .14 : .28)
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    gone = released ? 0 : gone + step
    const back = !on && gone < HOME, tense = (sign || wait > 0 && lull < 8) && !on && !t.reset && !back, waited = wait > 0 && !tense
    wait = tense ? wait + +sign * step : 0
    const next = tense ? 'last' : on ? weight - born < FALL ? 'fall' : weight - born < FALL + 2 ? 'burst' : HOLD[Math.floor((weight - born - FALL - 2) / span) % HOLD.length] : back ? 'home' : t.cut && shot > 3 || waited || t.reset || setup === 'home' ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (t.reset) {
      takes = cuts = 0
      gone = 99
      shut = flow = twist = spin = lean = bump = thrown = 0
      for (const r of rings) r.age = 9
    }
    if (cut) {
      setup = t.reset ? REST[0] : next
      shot = orbit = 0
      side = -side
      cuts = t.burst || t.reset ? 0 : cuts + 1
      first = weight
    }
    shot += step

    // The build pulls the field together and shuts the throat. Held for long, it breathes; a false sign lets it go.
    const goal = sign && tense ? wait > 16 && wait % 8 < 1.5 ? .5 : 1 : 0
    small = t.burst ? 1 - .5 * shut : small + (1 - small) * (1 - Math.exp(-dt * 8))
    if (on) shut *= Math.exp(-dt * 18) // the ring bursts open
    else shut += (goal - shut) * (1 - Math.exp(-step / (goal < shut ? .7 : t.hush > .5 ? 1.2 : 2.6)))

    // Inside out: a new field comes up through the throat and is the outer wall a moment later; the old one flies past the lens.
    // Once more when the lens is over the mouth.
    const again = setup === 'fall' && !twice && t.beat / 2 - born > .45 * FALL
    twice = t.burst ? false : twice || again
    if (t.burst || again || on && struck && (cut || (weight - first) % 2 === 0)) turned = 0
    else turned += dt
    const u = clamp(turned / TURN, 0, 1), grow = 1 - (1 - clamp(turned / (.7 * TURN), 0, 1)) ** 3, fly = u * u
    grown = turned < TURN ? grow + .22 * Math.sin(Math.PI * smooth(u)) : 1
    const shells: [size: number, light: number][] = turned < TURN ? [[Math.max(.03, grown), smooth(grow * 1.4)], [small * (1 + 5.5 * fly), (1 - smooth((u - .35) / .65))]] : [[1, 1]]

    // Kick: a jet both ways and a ring that runs out over the field. Beats 1 and 3 drive it too: many a kick is never detected.
    const kick = Math.min(...t.kicks), hit = kick < kicked
    kicked = kick
    if (!t.reset && (hit || struck && (v.bass > .15 || on)) && rings[slot].age > .16) {
      slot = (slot + 1) % rings.length
      const force = v.force * (t.burst ? 1.6 : on ? 1.25 : 1) * (1 - .55 * shut)
      Object.assign(rings[slot], { age: 0, force })
      thrown += 3.4 * force // the blow stretches the whole field, and it swings back
    } else for (const r of rings) r.age += dt * v.pace
    jet += ((tense ? .8 : on ? .8 : .52) - jet) * (1 - Math.exp(-dt * 6))
    // Snare: the meridians are thrown against each other and swing back.
    if (t.still && !still && !t.reset) {
      spin += way * (on ? 7.5 : 5.5) * v.force * (1 - .4 * shut)
      way = -way
    }
    still = t.still
    for (let i = 0, n = Math.max(1, Math.ceil(dt * 240 - 1e-6)); i < n; i++) {
      spin += (-170 * twist - 9 * spin) * dt / n
      twist += spin * dt / n
      thrown += (-150 * bump - 8 * thrown) * dt / n
      bump += thrown * dt / n
    }
    // Hats: a few single meridians.
    fresh = t.tick !== tick ? 1 : fresh * Math.exp(-dt * 11)
    if (t.tick !== tick) hats++
    tick = t.tick

    const rush = Math.exp(-Math.max(0, turned) * 5) * +on
    flow += dt * v.pace * (.42 + 1.1 * t.pressure + (on ? .5 : 0) + 3.4 * shut + 7 * rush + 1.3 * Math.exp(-rings[slot].age * 7))
    orbit += side * v.orbit * dt * (tense ? .1 : on ? .16 : .085)
    drift += side * v.orbit * dt * .05
    const tumble = on && (setup === 'wide' || setup === 'burst') ? LEAN[(weight - born) % LEAN.length] : 0
    lean = cut ? tumble : lean + (tumble - lean) * (1 - Math.exp(-dt * 9))
    const sway = .045 * Math.sin(time * .7) * v.orbit * (1 - shut)

    const m = clamp(shot / 8, 0, 1) * v.orbit, view = shoot(setup, setup === 'home' ? smooth(shot / HOME) * v.orbit : m, orbit)
    if (setup === 'fall') Object.assign(view, flight(clamp(t.beat / 2 - born, 0, FALL) / FALL)) // over the rim, into the mouth, down the throat
    if (setup === 'home') view.size = 1 + .9 * (1 - smooth(shot / 4))
    return {
      ...t, tense, cut, setup, view, orbit, flip: on && cuts % 2 > 0, back, shut, gone, flow, twist, bump, lean: lean + sway, shells, jet, drift,
      throat: view.throat * (1 - (setup === 'fall' ? .1 : .5) * t.pressure) * (1 - shut), squeeze: t.pressure, hat: [hats % 97, fresh] as const,
      rings: rings.map(r => [r.age * 2.1, r.force * Math.exp(-r.age * 2.4)] as const),
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
