// ФИБОНАЧЧИ · the cutting room. The broken beat of ШОРОХ, and what it does to a vortex of crystal scales. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { shoot, type Setup } from './shots'

const REST: readonly Setup[] = ['hero', 'near', 'low', 'hero', 'shards']
const HOLD: readonly Setup[] = ['blade', 'flower', 'back', 'rake', 'crown']
const DEEP = -4, NEAR = 1.6 // where a ridge starts in the throat, where it has passed the lens
const REST_FLOW = 13 // scales a second
const STAY = 2.4 // s: in the hold the lens moves on at the first weight after that
// How far the golden angle is bent on every weight of the hold: the arms wind up, straighten into rays and wind back.
const COILS = [-.0064, 0, .0055, .0012] // -.0064 stands the 21 arms up as rays
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const GOLDEN = 0.38196601125010515, CLASSES = 10920 // 8 · 3 · 5 · 7 · 13: the arms keep their numbers when the count starts again
const REPEAT = 273 // 13 · 21: every texture of the wall repeats after so many arms
const mod = (x: number, n: number) => ((x % n) + n) % n
/** The flight as the shaders take it: a part of one step, and what the whole steps have done to the numbering, so that nothing on the wall or on a scale ever jumps. */
export function count(fly: number) {
  const whole = Math.floor(fly), turns = Math.floor(-whole * GOLDEN)
  return { part: fly - whole, turn: -whole * GOLDEN - turns, shift: mod(whole, CLASSES), fold: [mod(8 * whole + 21 * turns, REPEAT), mod(-5 * whole - 13 * turns, REPEAT)] as const }
}

export function score() {
  const broken = clock()
  let last = NaN, weight = NaN, on = false, since = 99, gone = 99, setup: Setup = 'hero', shot = 0, takes = 0, cuts = 0, still = false, tick = 0, kicked = 9
  let fly = 4000, angle = 0, twist = 0, coil = 0, flat = 0, low = 0, usual = 0, push = 0, drift = 0, bristle = 0, inv = 0, snap = 0, family = 0, near = false, quiet = 0
  const ridges = [0, 1].map(() => ({ at: 99, high: 0 })), glints = [0, 1].map(() => ({ at: 99, high: 0 }))
  let ridge = 0, glint = 0, coils = 0, place = 0
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), ease = (k: number) => 1 - Math.exp(-dt * k)
    last = time
    const released = on && !t.on && !t.reset, struck = (t.weight !== weight || t.burst) && !t.reset
    weight = t.weight
    on = t.on
    if (t.burst) since = 0
    else since += dt
    gone = released ? 0 : gone + dt
    if (t.reset) {
      since = gone = 99
      takes = cuts = 0
      flat = bristle = inv = snap = push = twist = coil = 0
      low = usual = v.bass
      for (const r of [...ridges, ...glints]) r.at = 99
    }

    // Tension: every scale lies down, the throat closes, the flight nearly stops.
    if (struck || on) near = !on && v.build > (near ? .14 : .28)
    const tense = !on && (near || t.tense)
    flat += ((tense ? Math.max(.75, smooth(v.build * 1.2)) : 0) - flat) * ease(on ? 40 : tense ? 3.2 : 2.4)
    low += (v.bass - low) * ease(5)
    usual += (v.bass - usual) * ease(.25)
    const swell = clamp(1.8 * (low - .7 * usual), 0, 1) * (1 - flat)

    // Cuts: the drop opens where the lens is and dives; every phrase after it is another place. The release comes home.
    quiet += dt
    if (t.burst) place = 0
    else if (on && struck && shot > STAY) place++
    const next: Setup = on ? place ? HOLD[(place - 1) % HOLD.length] : 'dive' : released || t.reset ? 'hero' : t.cut && !tense && quiet > 10 * spb ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || released || next !== setup
    if (cut) {
      setup = next
      shot = quiet = 0
      cuts = t.burst || released || t.reset ? 0 : cuts + 1
    }
    shot += dt
    drift += dt * .35 * v.orbit

    // Kick: a ridge of raised scales runs from the throat to the lens. Beats 1 and 3 send one also where no kick is detected.
    const kick = Math.min(...t.kicks), hit = kick < kicked
    kicked = kick
    if ((hit || struck && on || struck && v.bass > .1) && !t.reset && ridges[ridge].at > DEEP + 1.4) {
      ridge = 1 - ridge
      Object.assign(ridges[ridge], { at: DEEP, high: (on ? 1.2 : 1.05) * v.force * (1 - .8 * flat) })
      push += on ? 10 : 5
    }
    for (const r of ridges) r.at += dt * (on ? 8 : 6)
    // Snare: one family of arms snaps up like armour, the next one takes over.
    if (t.still && !still) {
      snap = (on ? 1.15 : 1) * v.force * (1 - .8 * flat)
      family++
    }
    still = t.still
    snap *= Math.exp(-dt * 4.6)
    // Hats: a glint runs out along the lit arm and pulls the flight along.
    if (t.tick !== tick) {
      glint = 1 - glint
      Object.assign(glints[glint], { at: -5, high: 1.2 })
      push += 1.6
    }
    tick = t.tick
    for (const g of glints) g.at += dt * 11

    const view = shoot(setup, Math.min(1, shot / (8 * spb)), drift)
    push *= Math.exp(-dt * 5)
    const burst = 760 * Math.exp(-since / .2) * +on
    fly += dt * v.pace * (view.flow * (REST_FLOW * (1 - .8 * flat) * (on ? 2.1 : 1) + 5 * push * (1 - .7 * flat)) + burst)
    angle = (angle - dt * v.pace * (.006 + .008 * +on)) % 1 // the slow unwinding
    if (t.burst) coils = 0
    if (struck && on && since > .2) coil = COILS[coils++ % COILS.length]
    if (!on) coil = .0004 * Math.sin(.16 * drift) + .0022 * flat // tension winds it up
    twist += (coil - twist) * ease(on ? 7 : 2)

    // The front of the drop: every rank bristles from the throat outwards in a third of a second, then the scales stay half open.
    const front = on ? -5 + 22 * since : NEAR + 2 // the same numbers as in blade.vert
    bristle = on ? .5 + .75 * Math.exp(-Math.max(0, since - .28) / .5) : bristle * Math.exp(-dt * 2.2)
    inv += ((on ? view.flower : 0) - inv) * (cut && !on ? 1 : ease(4.2))
    if (cut && on && !view.flower) inv = 0
    const rays = on ? .35 + .65 * Math.exp(-Math.max(0, since - .3) / .7) : .35 * Math.exp(-gone * 3)
    // The lens is thrown forward with the drop: wide open at first, rolling, then it settles.
    const thrown = on ? Math.exp(-since / .2) : 0, eyes = { ...view, fov: view.fov + 34 * thrown * v.orbit, roll: view.roll - .55 * thrown * v.orbit + .07 * swell * Math.sin(1.7 * drift), at: [view.at[0] + .05 * swell * Math.sin(1.1 * drift), view.at[1] - .07 * swell, view.at[2]] as const }
    return {
      ...t, setup, view: eyes, cut, smear: on ? .13 * Math.exp(-since / .13) * v.orbit : 0, tense, flat, since, gone, fly, angle, twist, inv, flip: cuts % 2 > 0,
      horn: [.085 * (1 - .62 * flat) + .035 * swell + .05 * bristle * +on, .11 * (1 - .3 * flat), .62 + .3 * flat - .16 * swell, smooth(inv)] as readonly number[],
      arm: [view.arm[0] + .02 * Math.sin(drift), view.arm[1] + .12 * flat, view.arm[2] * (1 + .4 * swell), view.arm[3] * (1 - .35 * flat)] as readonly number[],
      ridge: ridges.flatMap(r => [r.at, r.at < NEAR + 1 ? r.high : 0]) as readonly number[],
      glint: glints.flatMap(g => [g.at, g.at < NEAR ? g.high : 0]) as readonly number[],
      snap: [family % 4, snap] as readonly number[],
      open: [front, bristle, flat, rays * smooth((since + .02) / .3 + (on ? 0 : 1))] as readonly number[],
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
