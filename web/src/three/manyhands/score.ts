// МНОГОРУКОСТЬ · the cutting room. The broken beat of ШОРОХ, and what it does to a fan of arms in front of a sun. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'

export const PAIRS = 10 // arms of the fan on each side
type Setup = 'hero' | 'near' | 'high' | 'last' | 'home' | 'burst' | 'hands' | 'wheel' | 'eclipse' | 'giant'
interface Shot {
  view: readonly [x: number, y: number, zoom: number, roll: number]
  sun: number; rose: number; man: number; moon: number
  /** 0: the arms grow from his shoulders, 1: from the middle of the sun. */
  hub: number
  drift: readonly [x: number, y: number, zoom: number] // over the shot
}
const base = { sun: 1.02, rose: 1.15, man: 1, moon: 0, hub: 0, drift: [0, .02, .05] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, view: [0, 0, 1, 0] },
  near: { ...base, view: [.16, .05, 1.28, -.045], drift: [-.3, 0, .06], sun: 1.1 },
  high: { ...base, view: [0, .1, .92, .03], sun: .92, rose: 1.2, drift: [0, -.05, .08] },
  last: { ...base, view: [0, .02, 1.06, 0], sun: .5, rose: .62, moon: 1, drift: [0, 0, .22] },
  home: { ...base, view: [0, .04, .94, 0], drift: [0, -.04, .06] },
  burst: { ...base, view: [0, -.06, .84, 0], sun: 1.75, rose: 1.5, drift: [0, .03, .1] },
  hands: { ...base, view: [1.02, .5, 2.05, -.14], sun: 1.45, rose: 1.4, drift: [-.3, .12, -.14] },
  wheel: { ...base, view: [0, -.15, .97, 0], sun: .86, rose: 1.12, man: 0, hub: 1, drift: [0, 0, .12] },
  eclipse: { ...base, view: [0, .02, .95, 0], sun: .98, rose: 1.24, moon: 1, drift: [0, .03, .1] },
  giant: { ...base, view: [-.12, .02, 1.62, .07], sun: 1.5, rose: 1.3, drift: [.26, .1, .08] },
}
const REST: readonly Setup[] = ['hero', 'near', 'high']
const HOLD: readonly Setup[] = ['hands', 'wheel', 'eclipse', 'giant', 'burst']
/** How the fan stands on each weight of the hold: where it begins and the step from arm to arm, radians from straight up. */
const FORMS: readonly (readonly [first: number, step: number])[] = [[.157, .314], [.06, .13], [.157, .314], [1.02, .125], [.157, .314], [.5, .19]]
const CLOSE = [[.157, .314], [.36, .2]] as const // near his hands the hands stay in the frame
const HELD = .06 // s: how long the drop holds its breath, everything pulled together
const HOME = 7 // beats after the release until everything is back
const QUIET = 24 // so long after it a thinner bass is only the end of the drop, no sign of another one
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number }
const { PI, cos, exp, floor, max, min, sin } = Math
const clamp = (x: number, a: number, b: number) => min(b, max(a, x))

export function score() {
  const broken = clock(), rings = new Float32Array(16).fill(9)
  let last = NaN, weight = NaN, setup: Setup = 'hero', shot = 0, takes = 0, on = false, near = false, wait = 0, lull = 0, gone = 99
  let kicked = 9, slot = 0, hat = 0, threw = 9, thrown = 0, burst = 99, snare = 0, frozen = 9, sharp = 0, low = 0, usual = 0
  // The fan has weight: thrown open it swings past its place and comes back.
  const swing = [.2, .25], speed = [0, 0]
  const spring = (i: number, to: number, dt: number, stiff: number, loose: number) => {
    for (let k = 0; k < 4; k++) { const d = dt / 4; speed[i] += d * (stiff * stiff * (to - swing[i]) - 2 * loose * stiff * speed[i]); swing[i] += d * speed[i] }
    return swing[i]
  }
  let first = .2, step_ = .25, walk = 20, steps = 80, reach = 1, sun = 1.02, moon = 0, rose = 1.15, open = 1, turn = 0, spin = 0, man = 1, hub = 0, tight = 0, sim = 0, count = 0, whirl = 0
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    on = t.on
    if (t.burst) burst = 0
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || on) near = !on && v.build > (near ? .14 : .28)
    const sign = t.tense && gone > QUIET || near
    lull = sign ? 0 : lull + step
    gone = released ? 0 : gone + step
    const back = !on && gone < HOME, tense = (sign || wait > 0 && lull < 6) && !on && !t.reset && !back, waited = wait > 0 && !tense
    wait = tense ? wait + step : 0
    const next: Setup = tense ? 'last' : on ? t.phrase ? HOLD[(t.phrase - 1) % HOLD.length] : 'burst' : back ? 'home' : t.cut && shot > 6 || waited || t.reset || setup === 'home' ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (t.reset) { takes = 0; gone = burst = 99; threw = frozen = 9; rings.fill(9); for (let i = 0; i < 4; i++) rings[4 * i + 1] = 0 }
    if (cut) { setup = t.reset ? 'hero' : next; shot = 0; count = weight }
    shot += step
    sim += dt * v.pace
    const s = SHOTS[setup], hard = t.reset || cut && (on || setup === 'home' && false) && !t.burst, n = weight - count
    const ease = (now: number, to: number, rate: number) => hard ? to : now + (to - now) * (1 - exp(-dt * rate))

    // The bass opens the fan, a build folds it up behind him, the drop throws it round the whole circle.
    if (t.reset) low = usual = v.bass
    low += (v.bass - low) * (1 - exp(-dt * 5))
    usual += (v.bass - usual) * (1 - exp(-dt / 5))
    tight = ease(tight, tense ? 1 : 0, on ? 30 : 1.6)
    const fold = smooth(max(tight, clamp(1.15 * v.build, 0, 1) * +tense)), bass = clamp(1.5 * (low - usual), -.16, .22), quick = on ? 13 : 3.2
    // At rest the beat still sets the spacing: wide on one, close on three.
    const form = on ? setup === 'hands' ? CLOSE[n % 2] : FORMS[setup === 'wheel' ? 0 : n % FORMS.length] : [.2 + (tense ? 0 : .05 * (weight % 2)), .252 * (1 + bass) * (tense ? 1 : 1.05 - .16 * (weight % 2))]
    const goal = [form[0] * (1 - .75 * fold), form[1] * (1 - .8 * fold) * (on ? 1 + .5 * bass : 1)]
    if (hard) { swing[0] = goal[0]; swing[1] = goal[1] * .72; speed.fill(0) }
    if (on && t.birth < HELD) {
      swing[0] = .05
      swing[1] = .055
      speed.fill(0)
      sun = .46
      rose = .6
      moon = 1
      open = .5
      reach = .78
    }
    first = spring(0, goal[0], dt, on ? 21 : tense ? quick : 11, on ? .5 : .8)
    step_ = spring(1, goal[1], dt, on ? 21 : tense ? quick : 11, on ? .42 : .8)
    reach = ease(reach, on ? 1.12 : 1 - .2 * fold, quick)
    sun = ease(sun, s.sun * (tense ? 1 - .18 * fold : 1), t.birth < .6 ? 9 : 2.2)
    moon = ease(moon, s.moon * (tense ? fold : 1), on ? 14 : 3)
    rose = ease(rose, s.rose, on ? 10 : 2.4)
    open = ease(open, tense ? .55 : on ? 1.12 + .3 * (n % 2) : 1.04 + .16 * exp(-kicked * 7), on ? 10 : tense ? 2 : 12)
    // The wheel goes on by one arm with every weight.
    whirl = hard ? 0 : whirl + ((s.hub ? PI / PAIRS * n : 0) - whirl) * (1 - exp(-dt * 11))
    man = ease(man, s.man, 9)
    hub = ease(hub, s.hub, 9)
    // The rose is a wheel with twelve teeth: it goes on by one with every weight of the hold.
    if (struck && on) spin += PI / 6 * (t.burst ? 3 : 1)
    if (!on) spin += dt * (tense ? .5 : .035)
    turn = hard && !on ? spin : turn + (spin - turn) * (1 - exp(-dt * (on ? 7 : 8)))

    // From beat to beat every gesture goes one place on, away from him: a quick move, then it hangs there.
    if (!t.reset) steps = max(steps, floor(t.beat + 1e-6) >= 0 ? steps : 0) + step
    const whole = floor(steps), q = steps - whole
    walk = (whole + smooth(q / .42)) * (tense ? .5 : .5)
    kicked += dt; threw += dt; burst += dt; frozen += step
    const kick = min(...t.kicks), hit = kick < .02 && kicked > .1
    if (hit || t.burst) {
      kicked = 0
      slot = (slot + 1) % 4
      rings.set([.1, (t.burst ? 2.6 : on ? 1.25 : 1.05) * v.force, t.burst ? .24 : .085, 0], 4 * slot)
    }
    for (let i = 0; i < 4; i++) { rings[4 * i] += dt * (t.burst ? 3 : 2.1); rings[4 * i + 1] *= exp(-dt * 2.6); rings[4 * i + 2] += dt * .05 }
    if (v.snare >= .5 && snare < .5 && !t.reset) { frozen = 0; sharp = (sharp + 3) % 7 }
    snare = v.snare
    if (t.tick !== hat && !t.reset) { threw = 0; thrown = .5 + .5 * v.hats }
    hat = t.tick
    const u = min(1, shot / 8), arrive = on && t.birth < 1 ? .62 * exp(-t.birth * 9) : 0, jolt = on ? .05 * exp(-t.birth * 5) * sin(t.birth * 34) : 0
    return {
      ...t, tense, back, cut, setup, count: n, shot, fold, first, step: step_, reach, walk, hub, man, moon, burst, tight, sim, frozen, sharp, kicked, on,
      view: [s.view[0] + s.drift[0] * u, s.view[1] + s.drift[1] * u, s.view[2] * (1 + s.drift[2] * u) * (1 + arrive) + .02 * exp(-kicked * 8), s.view[3] + jolt] as [number, number, number, number],
      sun: [0, -.15, sun, moon] as [number, number, number, number], rings,
      rose: [rose, turn, open, tense ? 1.25 : 1] as [number, number, number, number],
      throw: [threw, thrown * v.force * (on ? 1.2 : .9), burst, .55] as [number, number, number, number],
      flare: on ? exp(-t.birth * 2.4) : 0,
      whirl,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
export interface Joints { shoulder: [number, number]; elbow: [number, number]; hand: [number, number]; solid: number; sharp: number; dust: number }

/** Where one arm of the fan is in the world. `rank`: how many places it has gone since it left him; `side` -1 or 1. */
export function place(t: Take, rank: number, side: number): Joints {
  const still = t.frozen < .7 && Math.round(rank) % 7 === t.sharp, sway = still ? 0 : 1
  const a = t.first + (rank - .5) * t.step + sway * .022 * sin(t.sim * .9 + rank * 1.7), sa = sin(a), ca = cos(a), mix = (x: number, y: number) => x + (y - x) * t.hub
  const blow = (t.on ? .1 : .075) * exp(-(((t.kicked - .035 * rank) / .07) ** 2)) + (still ? .05 : 0)
  const far = mix((1.12 + .4 * sa * sa - (ca < 0 ? .1 * ca * ca : 0)) * t.reach, 1.02) * (1 + blow + sway * .014 * sin(t.sim * .7 + rank * 2.3))
  const cy = mix(-.4, t.sun[1]), hand: [number, number] = [side * far * sa, cy + far * ca]
  const shoulder: [number, number] = [side * mix(.27 + .11 * sa, .14 * sa), mix(-.42 + .08 * ca, cy + .14 * ca)]
  const bow = mix(.085 + .025 * sin(rank * 2.1 + t.sim * .4), .1), l = .53
  const elbow: [number, number] = [shoulder[0] + (hand[0] - shoulder[0]) * l + side * bow * ca, shoulder[1] + (hand[1] - shoulder[1]) * l - bow * sa]
  if (t.hub > 0 && t.whirl) {
    const c = cos(t.whirl), k = sin(t.whirl)
    for (const p of [hand, shoulder, elbow]) { const x = p[0], y = p[1] - cy; p[0] = c * x + k * y; p[1] = cy + c * y - k * x }
  }
  // A new one comes out of him, the last one goes to dust.
  const end = t.on ? PAIRS - .6 : 8.2, fresh = smooth((rank + .1) / .7), old = clamp((rank - (end - 2.4)) / 2.4, 0, 1)
  return { shoulder, elbow, hand, solid: fresh * (1 - smooth((old - .6) / .4)) * (1 - .1 * old), sharp: still ? 1 - .6 * t.frozen : 0, dust: .1 + .62 * old + .1 * rank / PAIRS }
}
