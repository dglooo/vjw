// СВОД · the cutting room. The broken beat of ШОРОХ, and what it does to sixteen tiers of shutters. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { TIERS } from './blocks'
import { shoot, SHOTS, type Setup, type Shot } from './shots'

const REST: readonly Setup[] = ['hero', 'lean', 'hero', 'ribs']
const HOLD: readonly Setup[] = ['back', 'along', 'axis', 'between', 'edge']
const FLY = 1.2, HOLDS = 2.4 // seconds: the next beat 1 or 3 after them cuts; the clock may count a fast track at half its speed
const HOME = 6 // beats until the vault is itself again
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** Out fast, stands open, comes back and locks with a small knock. */
const unlock = (s: number) => s < 0 ? 0 : smooth(s / .06) * (1 - smooth((s - .15) / .2)) + .12 * Math.exp(-(((s - .42) / .035) ** 2))
const iris = (s: number) => smooth(s / .085) * (1 - smooth((s - .13) / .27))

export function score() {
  const broken = clock(), tiers = new Float32Array(4 * TIERS)
  let last = NaN, setup: Setup = 'hero', shot = 0, side = 1, takes = 0, way = .35, weight = NaN, struck = 9, seen = 0, closedAt = 0
  let on = false, near = false, wait = 0, shut = 0, held = 0, gone = 99, since = 99, kicked = 9, next = 0, low = 0, light = 1, turns = 0, swung = 9, tick = 0, spark = 0
  let rake = 0, raked = 9, snare = 0, force = 1
  const open = [0, 1, 2].map(() => ({ tier: -99, since: 9, force: 0 }))
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * clamp(sync.bpm || 174, 60, 240) / 60
    last = time
    const released = on && !t.on && !t.reset, main = (t.burst || t.weight !== weight) && !t.reset
    on = t.on
    weight = t.weight
    near = !on && v.build > (near ? .1 : .2)
    since = t.burst ? 0 : since + dt
    gone = t.reset || t.burst ? 99 : released ? 0 : gone + step
    const back = !on && gone < HOME, tense = !on && !back && !t.reset && (t.tense || near)
    wait = tense ? wait + step : 0
    if (t.reset) {
      Object.assign(open[0], { tier: -99 })
      shut = held = low = takes = rake = turns = 0
      since = struck = 99
      way = .35
      light = 1
    }

    // The set-up: rests change with the phrases of the clock, the hold cuts on every phrase.
    const want: Setup = tense ? 'last' : t.burst ? 'launch' : on ? main && seen > (setup === 'launch' ? FLY : HOLDS) ? HOLD[held++ % HOLD.length] : setup : back ? 'home' : setup === 'home' || setup === 'last' ? 'hero' : t.cut && !t.reset ? REST[++takes % REST.length] : t.reset ? 'hero' : setup
    const cut = t.reset || t.burst || want !== setup
    if (t.burst) {
      held = 0
      closedAt = shut
    }
    if (cut) {
      const stay = (SHOTS[want] as Shot).stay
      setup = want
      shot = seen = 0
      side = -side
      if (stay !== undefined) way = Math.floor(way) + stay
    }
    shot += step
    seen += dt

    // The shutters close from the far end to the lens. Nobody knows how long a build lasts: after sixteen beats they breathe once every eight.
    const goal = tense ? wait > 16 && wait % 8 < 1.5 ? .5 : clamp(.3 + .9 * Math.max(v.build, t.hush * .8), 0, 1) : 0
    shut = on ? 0 : shut + (goal - shut) * (1 - Math.exp(-step / (goal < shut ? .8 : 1.7)))

    // Kick: one tier unlocks, each time one further up. On beats 1 and 3 there is always a blow, as long as there are drums at all.
    const kick = Math.min(...t.kicks), hit = kick < kicked
    kicked = kick
    force = hit ? 1 : force * Math.exp(-step / 6)
    for (const o of open) o.since += dt
    if (hit || main && force > .3 && kick > .12) {
      Object.assign(open[next % 3], { tier: Math.floor(way) + 1 + next % 3, since: 0, force: v.force * (hit ? 1 : .7) })
      next++
    }
    struck = main ? 0 : struck + dt
    swung += dt
    if (main && (on || turns % 2)) { // back at rest the stars lie one behind the other again
      turns++
      swung = 0
    }
    // Snare: the thin rays are raked round over the next ring. Hats: grains catch the light.
    raked += dt
    if (v.snare >= .5 && snare < .5 && raked > .12) raked = 0
    snare = v.snare
    rake += dt * (.03 + 3.4 * Math.exp(-raked * 9))
    spark = t.tick !== tick ? 1 : spark * Math.exp(-dt * 9)
    tick = t.tick
    low += (v.bass - low) * (1 - Math.exp(-dt * 7))

    const cruise = SHOTS[setup].speed * (1 - .8 * shut) * v.pace, surge = Math.min(...open.map(o => o.since))
    way += dt * (cruise * (.7 + 1.3 * Math.exp(-surge * 5)) + (since < 4 && on ? 10.5 * v.pace * Math.exp(-since * 3.2) : 0))
    light += ((on ? 1.08 + .6 * Math.exp(-since * 1.6) : 1 + 1.3 * shut) - light) * (1 - Math.exp(-dt * (on ? 9 : 5)))
    const u = clamp(shot / (on ? 8 : 16), 0, 1), view = shoot(setup, u, side, time * .55, v.orbit), sign = 'back' in view && view.back ? -1 : 1
    const rush = on ? smooth(since / .05) * Math.exp(-since * 2.8) : 0
    view.fov += 30 * rush
    view.roll += .05 * Math.sin(since * 44) * Math.exp(-since * 7) * v.orbit
    const first = sign > 0 ? Math.floor(way) - +(view.stay !== undefined) : Math.floor(way) + 2 // the look sideways sees one more tier behind it
    for (let i = 0; i < TIERS; i++) {
      const id = first + sign * i, rel = id - way, ahead = Math.abs(rel), odd = id % 2 ? 1 : -1
      const late = since - .03 * ahead, fold = on ? iris(struck - .028 * ahead) * +(since > .5) : 0 // the drop runs from near to far, and so does every fold
      const burst = on ? 1 - Math.exp(-Math.max(0, late) * 13) : back ? 1 - smooth(gone / 4) : 0, clear = smooth((ahead - .08) / .35)
      const closed = on ? closedAt * (1 - burst) : smooth(1.7 * shut - .7 * (1 - Math.min(1, ahead / 7)))
      const free = open.reduce((s, o) => o.tier === id ? s + o.force * unlock(o.since) : s, 0), fling = on ? .8 * Math.exp(-Math.max(0, late) * 1.9) * burst : 0
      const swing = turns - 1 + smooth((swung - .028 * ahead) / .19)
      tiers.set([
        1 + .3 * burst + .4 * fling + .06 * free - .62 * fold * clear * v.force,
        odd * (.012 + .1 * low * (1 - .7 * shut)) + (turns ? odd * swing * Math.PI / 8 : 0) + .012 * Math.sin(time * .5 + id * 2.1),
        .17 * free + fling + .1 * burst * (1 - fold), closed * clear,
      ], 4 * i)
    }
    return { ...t, tense, cut, back, setup, view, shut, tiers, way, first, sign, light, turns, rake: [rake, .5 + 1.5 * Math.exp(-raked * 3.5), smooth((shut - .5) / .35)] as const, pulse: [11 * Math.min(surge, since), (on ? 1.2 : 1.1) * Math.exp(-3.2 * Math.min(surge, since)) + 1.6 * rush] as const, spark, streak: rush * 1.6, rush }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
