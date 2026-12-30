// СТОЛБЫ · the cutting room. The broken beat of ШОРОХ, and what it does to a floor of steel with something huge under it. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { field, SPEED, type Form, type Order } from './field'
import { shoot, type Setup } from './shots'

// Every order was picked by eye. The drop has two shots of its own; the hold after it has an odd length, so each round is the mirror image of the last one.
const REST: readonly Setup[] = ['hero', 'low', 'flank', 'hero', 'macro']
const HOLD: readonly Setup[] = ['street', 'relief', 'wave', 'skyline', 'titan']
const FALL = 2 // bar halves: how long the lens falls before the thing itself breaks out
/** Where a blow comes from, phrase after phrase: x and z from the middle of the form. */
const FROM: readonly (readonly [number, number])[] = [[0, 0], [-8, 5], [7, 6], [3, -9]]
const LOCK = .6, GLIDE = .86 // beats: how long the snare holds the field, how long the lens glides on
const RUN = 3, DARK = 4.4, HOME = 8 // beats after the release: until the wave has reached the lens, until the thing below stirs again, until everything is back
const FAR = -22 // where the wave comes into sight
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const glided = (x: number) => { const q = clamp(x, 0, GLIDE); return q / 2 - Math.sin(2 * Math.PI * q / GLIDE) * GLIDE / (4 * Math.PI) }

export function score() {
  const broken = clock(), steel = field(), order = { form: 'dome', body: [0, 0], swell: 1, phase: 0, shut: 0, quench: -99, glow: 0, pull: 1, loose: 1, eye: [0, 9, 0], stand: [0, 9, 0, 0, -1] } as { -readonly [K in keyof Order]: Order[K] }
  let last = NaN, weight = NaN, setup: Setup = REST[0], shot = 0, cuts = -1, orbit = 0, side = 1, glide = 9, lock = 9, still = false
  let on = false, near = false, wait = 0, lull = 0, gone = 99, shut = 0, takes = 0, force = 0, kicked = 9, way = 0, owed = 0
  let low = 0, usual = 0, tick = 0, first = 0, born = 0, turned = 0
  // What flies off the tops: the last hat, the last blow.
  const leaps = [0, 1].map(() => ({ at: [0, 0] as [number, number], since: 9, force: 0, count: 0 }))
  const leap = (i: number, x: number, z: number, force: number, since = 0) => Object.assign(leaps[i], { at: [x, z], since, force, count: leaps[i].count + 1 })
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    on = t.on
    if (t.burst) born = weight
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || on) near = !on && v.build > (near ? .14 : .28)
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    gone = released ? 0 : gone + step
    const back = !on && gone < HOME, tense = (sign || wait > 0 && lull < 8) && !on && !t.reset && !back, waited = wait > 0 && !tense
    wait = tense ? wait + +sign * step : 0
    const next = tense ? 'last' : on ? t.phrase ? HOLD[(t.phrase - 1) % HOLD.length] : weight - born < FALL ? 'fall' : 'erupt' : back ? 'home' : t.cut && shot > 3 || waited || t.reset || setup === 'home' ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (t.reset) {
      takes = cuts = 0
      gone = 99
      shut = 0
    }
    if (cut) {
      setup = t.reset ? REST[0] : next
      shot = orbit = 0
      side = -side
      cuts = t.burst || t.reset ? 0 : cuts + 1
      first = weight
    }
    shot += step

    // The thing below goes where the bass takes it, and rises with it.
    if (t.reset) low = usual = v.bass
    low += (v.bass - low) * (1 - Math.exp(-dt * 4))
    usual += (v.bass - usual) * (1 - Math.exp(-dt / 6))
    way += dt * v.pace * (.22 + 1.5 * t.pressure)
    // Tension presses the field flat, a held breath does it faster. Nobody knows how long it lasts: after sixteen beats the light comes back
    // every eight and goes again, and when the sign was a false one it simply comes back.
    const goal = sign && tense ? wait > 16 && wait % 8 < 1.5 ? .3 : 1 : 0
    shut += (goal - shut) * (1 - Math.exp(-step / (goal < shut ? .9 : t.hush > .5 ? 2.4 : 4.2)))
    if (on || cut && !tense) shut = 0
    const view = shoot(setup), running = back && gone < DARK, u = Math.min(1, setup === 'fall' ? (t.beat / 2 - born) / FALL : shot / 8), n = weight - first, w = clamp(t.beat / 2 - Math.floor(t.beat / 2 + 1e-6), 0, 1)
    turned += ((on ? n + smooth(w * 3.2) : 0) - turned) * (cut ? 1 : 1 - Math.exp(-dt * 30))
    const [gx, gz] = [view.at[0] - view.eye[0], view.at[2] - view.eye[2]], far = Math.hypot(gx, gz) || 1
    order.stand = [...view.eye, gx / far, gz / far]
    order.form = (running ? 'flat' : view.form) as Form
    order.body = [view.body[0] + view.roam * Math.sin(way), view.body[1] + .6 * view.roam * Math.sin(.63 * way)]
    order.swell = (back ? smooth((gone - DARK) / 3.4) : 1) * (1 + clamp(1.6 * (low - usual), -.22, .3))
    order.phase = !on ? 0 : setup === 'skyline' || setup === 'fall' ? n : setup === 'wave' ? .2 + turned / 7 : turned * .08
    order.shut = shut
    order.glow = order.form === 'dome' ? .38 * order.swell : 0
    const shell = order.form === 'titan' // every weight throws it apart, and it is back before the next one
    order.pull = shell ? 4 : 1
    order.loose = shell ? 12 : 1
    order.quench = running ? FAR + (view.eye[2] + 4 - FAR) * gone / RUN : -99

    // A snare stops every pillar where it is; the lens flies on. Then the steel makes up for the time it lost.
    // A snare on a weight is the blow itself and stops nothing. The shell is never stopped.
    if (t.still && !still) {
      glide = 0
      force = 1
      if (w > .15 && w < .85) lock = 0
    }
    still = t.still
    const g = glided(glide), held = lock < LOCK && !cut && !tense && !shell
    glide += step
    lock += step
    orbit += side * v.orbit * (dt * (tense ? .012 : on ? .055 : .04) + (on ? 1.5 : .95) * spb * (glided(glide) - g) * (1 - shut))
    const s = shoot(setup, u * v.orbit, orbit)
    order.eye = s.eye
    if (t.reset) steel.set(order, 1)
    else if (t.burst || on && cut) steel.set(order, t.burst ? .9 : setup === 'erupt' ? .08 : .75, t.burst)
    else if (released) steel.sweep(FAR, (s.eye[2] - FAR) / (RUN * spb))

    // Beats 1 and 3: the front runs, as long as there are drums at all: many a kick is never detected. One between them sends a weaker one. Where the lens looks, oil flies off the tops as it passes.
    const kick = Math.min(...t.kicks), hit = kick < kicked, [ax, az] = [s.at[0] - s.eye[0], s.at[2] - s.eye[2]], ahead = Math.hypot(ax, az) || 1
    const before = (far: number) => { const q = Math.min(far, ahead) / ahead; return [s.eye[0] + ax * q, s.eye[2] + az * q] as const }, spot = before(3.6)
    if (hit) force = 1
    kicked = kick
    force *= Math.exp(-step / 5)
    const from = FROM[(on ? t.phrase : takes) % FROM.length], x = order.body[0] + from[0], z = order.body[1] + from[1], main = struck && !t.reset && (force > .3 || t.burst)
    const blow = back ? 0 : v.force * (main ? t.burst ? 1.6 : setup === 'relief' ? .5 : shell ? 5.5 : on ? 1.25 : .8 : hit && w > .2 && w < .8 ? on ? .6 : .4 : 0)
    if (blow) {
      steel.strike(x, z, blow, shell)
      if (!shell) leap(1, ...spot, .7 + blow, -Math.hypot(x - spot[0], z - spot[1]) / SPEED) // the front of a shell never reaches the lens
    }
    if (struck && !cut && setup === 'skyline') steel.turn(x, z)
    if (t.tick !== tick && !back && shut < .3) {
      steel.tick(t.tick, ...before(6))
      leap(0, ...spot, 1)
    }
    tick = t.tick
    const extra = held ? 0 : Math.min(owed, dt * .8), matter = held ? 0 : (dt + extra) * v.pace
    owed = cut ? 0 : Math.min(.3, owed + (held ? dt : -extra))
    for (const l of leaps) l.since = cut && !t.burst ? 9 : l.since + matter
    const thud = steel.step(matter, order)
    return { ...t, tense, cut, setup, view: s, orbit, flip: cuts % 2 > 0, u, back, held, shut, order, steel, leaps, thud, gone }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
