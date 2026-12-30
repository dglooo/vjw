// ТЕНИ · the cutting room. The broken beat of ШОРОХ, and people of whom only the shadows are left. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { play, LOCK, pulled } from './play'
import { shoot, type Setup } from './shots'

// Every order was picked by eye. Both lists have an odd length, so each round is the mirror image of the last one.
const REST: readonly Setup[] = ['hero', 'alone', 'pond', 'hero', 'bough']
const HOLD: readonly Setup[] = ['gate', 'brow', 'water', 'palm', 'meet']
const GLIDE = .86 // beats: how long the lens glides on after a snare
const HOME = 12 // beats after the release until everything is as it was
export const RINGS = 6
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const glided = (x: number) => { const q = clamp(x, 0, GLIDE); return q / 2 - Math.sin(2 * Math.PI * q / GLIDE) * GLIDE / (4 * Math.PI) }

export function score() {
  const broken = clock()
  let last = NaN, weight = NaN, setup: Setup = REST[0], shot = 0, cuts = -1, orbit = 0, side = 1, glide = 9, still = false
  let on = false, near = false, wait = 0, lull = 0, left = 0, gone = 99, hollow = 99, takes = 0, force = 0, kicked = 9, first = 0
  let low = 0, usual = 0, tick = 0, since = 9, blow = 9, power = 0, turn = 0, ring = 0
  // Each group has a time of its own: where it is in its gestures, how fast, and how long a snare has held it.
  const own = [0, 1, 2, 3].map(() => ({ s: 0, v: 0, held: 9, way: 1 }))
  const rings = Array.from({ length: RINGS }, () => ({ at: [0, 0] as [number, number], age: 99, force: 0 }))
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    // In a breakdown the tempo is a guess, and mostly too slow. What empties the wood and fills it again counts beats of 160 a minute or more.
    const haste = Math.max(step, dt / .375)
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    on = t.on
    // Beats since the low end last pushed. Two bars without it are a breakdown: the wood empties once. Later on in there a rising build
    // says that the drop is near, and it takes less of it. A track that has not pushed yet has nothing to lose.
    // The clock's own breath is not enough: it also comes when only the bass line dips.
    hollow = t.reset ? 99 : on || gone < HOME || t.pressure > .4 ? 0 : hollow + haste
    if (struck || on) near = !on && (hollow > 6 && hollow < 20 || v.build > (near || wait || hollow > 6 ? .14 : .28))
    lull = near ? 0 : lull + haste * (hollow ? 1 : 2) // the low end is back: either it drops now, or that was no build
    gone = released ? 0 : gone + haste
    const back = !on && gone < HOME, tense = (near || wait > 0 && lull < 8) && !on && !t.reset && !back, waited = wait > 0 && !tense
    // They come back no faster than they left: a tension that stops for a bar and goes on does not start again. Drums bring them back at once.
    left = on || t.reset || !hollow && !tense ? 0 : tense ? wait || left : Math.max(0, left - 1.5 * haste)
    wait = tense ? (wait || left) + haste : 0
    const next = tense ? 'last' : on ? t.phrase ? HOLD[(t.phrase - 1) % HOLD.length] : 'rise' : back ? 'home' : t.cut && shot > 3 || waited || t.reset || setup === 'home' ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (t.reset) {
      takes = cuts = 0
      gone = 99
    }
    if (cut) {
      setup = t.reset ? REST[0] : next
      shot = orbit = 0
      side = -side
      cuts = t.burst || t.reset ? 0 : cuts + 1
      first = weight
      for (const o of own) Object.assign(o, { s: 0, v: 0, held: 9 })
      for (const r of rings) r.age = 99
    }
    shot += step
    const base = shoot(setup), n = weight - first, w = clamp(t.beat / 2 - Math.floor(t.beat / 2 + 1e-6), 0, 1)

    // A snare holds one of them where it is, while the light goes on: its shadow is pulled aside. Then it makes up for the time it lost.
    if (t.still && !still && !tense) {
      glide = 0
      force = 1
      if (!back && setup !== 'rise') {
        const i = turn++ % base.groups.length
        Object.assign(own[i], { held: 0, way: turn % 2 ? 1 : -1 })
      }
    }
    still = t.still
    const g = glided(glide)
    glide += step
    orbit += side * v.orbit * (dt * (tense ? .012 : on ? .055 : .04) + (on ? 1.5 : .95) * spb * (glided(glide) - g) * +!tense)
    // Everything heavy follows the beat late, like something under water. Fixed slices: the same picture at 30 and 60 frames a second.
    const slices = Math.ceil(dt * 240 - 1e-6), d = slices ? dt / slices : 0, k = on ? 10 : 7
    for (let i = 0; i < slices; i++) for (const o of own) {
      o.held += d / spb
      if (o.held < LOCK) o.v = 0
      else o.s += (o.v += (k * k * (n - o.s) - 2 * k * o.v) * d) * d
    }

    // Beats 1 and 3 land on them, as long as there are drums at all: many a kick is never detected. One between them is weaker.
    const kick = Math.min(...t.kicks), hit = kick < kicked
    if (hit) force = 1
    kicked = kick
    force *= Math.exp(-step / 5)
    blow += dt
    for (const r of rings) r.age += dt
    const main = struck && !t.reset && (force > .3 || t.burst), much = tense ? 0 : v.force * (main ? t.burst ? 1.5 : on ? 1.2 : .85 : hit && w > .2 && w < .8 ? on ? .7 : .5 : 0)
    if (t.burst) [3.4, 2.7, 2.1].forEach((f, i) => Object.assign(rings[ring++ % RINGS], { at: [...base.groups[0].at], age: -.24 * i, force: f }))
    if (much) {
      blow = 0
      power = much
      if (!t.burst) for (const l of base.groups.slice(0, 2)) Object.assign(rings[ring++ % RINGS], { at: [...l.at], age: -.3, force: much }) // it reaches the feet later
    }
    // Nobody is left. But something heavy comes through the water towards the lens, step by step, as long as there are drums.
    if (tense && main && wait > 6) Object.assign(rings[ring++ % RINGS], { at: [ring % 2 ? 1.1 : -1.1, -5 - 20 * Math.exp((6 - wait) / 9)], age: 0, force: 1.6 })
    since = t.tick === tick ? since + dt : 0
    tick = t.tick
    if (t.reset) low = usual = v.bass
    low += (v.bass - low) * (1 - Math.exp(-dt * 1.2))
    usual += (v.bass - usual) * (1 - Math.exp(-dt / 6))
    // The drop throws the lens forwards and shakes it.
    const crash = setup === 'rise', jolt = crash ? Math.exp(-4.5 * t.birth) * v.orbit : 0, view = shoot(setup, (crash ? 1 - Math.exp(-2.4 * t.birth) : Math.min(1, shot / 8)) * v.orbit, orbit)
    return {
      ...t, tense, cut, setup, orbit, back, gone, wait, rings, flip: cuts % 2 > 0,
      ...play({ setup, base, own, steps: 2 * (n + smooth(w * 1.5)), shot, wait, gone, time, tense, blow, power }),
      view: { ...view, roll: view.roll + .03 * jolt * Math.sin(37 * t.birth), eye: [view.eye[0], view.eye[1] + .22 * jolt * Math.sin(29 * t.birth + 1), view.eye[2]] as const },
      push: (setup === 'rise' && t.birth < 1.3 ? [...base.groups[0].at, 40 * t.birth, 3.4 * Math.exp(-2 * t.birth)] : [...base.groups[0].at, 15 * blow, power * Math.exp(-2.6 * blow)]) as readonly number[],
      gust: [12 * (1 - Math.exp(-2.2 * t.birth)), 26 * Math.exp(-2.2 * t.birth)] as const,
      blast: [...base.groups[0].at, setup === 'rise' ? t.birth : 99] as readonly number[],
      drip: [t.tick % 97, since, tense ? 0 : v.force] as const,
      shut: tense ? smooth(wait / 15) : 0, swell: clamp(1.4 * (low - usual), -.1, .1), aside: own[0].way * pulled(own[0].held),
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
