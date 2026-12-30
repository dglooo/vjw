// ЧЕЛОВЕК ИЗ ПЕПЛА · the cutting room. The broken beat of ШОРОХ, and what it does to a body of ash. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import type { Setup } from './shots'

// Every order was picked by eye.
const REST: readonly Setup[] = ['hero', 'far', 'touch', 'wake', 'hero', 'giant']
const HOLD: readonly Setup[] = ['burst', 'giant', 'far', 'wake', 'hero']
const FREEZE = .86 // beats, as long as ШОРОХ holds its breath: the lens glides on
const GATHER = .18, SEATED = 1.8 // beats after a tear: everything is called home, and when the wind may have it again
const HOME = 7 // beats until everything is back after the drop
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const glided = (x: number) => { const q = clamp(x, 0, FREEZE); return q / 2 - Math.sin(2 * Math.PI * q / FREEZE) * FREEZE / (4 * Math.PI) }

export function score() {
  const broken = clock()
  let last = NaN, weight = NaN, setup: Setup = REST[0], shot = 0, side = 1, orbit = 0, glide = 9
  let on = false, near = false, wait = 0, lull = 0, back = 1, still = false, kicked = 9, blows = 0, stop = 9
  let snares = 0, stood = 9, spot = 0, whole = 1, shut = 0, tear = 1, age = 0, hang = 9, rush = 0
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || t.on) near = !t.on && v.build > (near ? .14 : .28)
    // Just before a drop the signs may fail for a bar or two: a fill, a voice. The body stays closed.
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    back = released ? 0 : Math.min(1, back + step / HOME)
    const tense = (sign || wait > 0 && lull < 8) && !t.on && !t.reset && back >= 1, waited = wait > 0 && !tense
    wait = tense ? wait + +sign * step : 0
    const next = tense ? 'last' : t.on ? HOLD[t.phrase % HOLD.length] : back < 1 && !t.reset ? setup : t.cut && shot > 3 || waited || t.reset || struck && setup === 'burst' ? REST[t.phrase % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (cut) {
      setup = next
      shot = orbit = 0
      side = -side
    }
    on = t.on
    // The snare stops the ash where it is. The lens does not stop, and neither does the person inside.
    const stops = t.still && !still
    if (stops) glide = 0
    still = t.still
    hang += step
    const kick = Math.min(...t.kicks), blow = kick < kicked && !t.reset && !t.burst && !t.still && !(tense && shut > .6)
    kicked = kick
    if (blow) blows++
    // In the hold the person stands in the storm. The first frame of the drop and every new phrase tear all of them away, and
    // within a beat they stand again, somewhere else. In between, a snare takes what lies on top and the side of the wind.
    let burst = 0, part = 1
    stood += step
    if (t.on && !t.reset) {
      if (cut) {
        burst = t.burst ? 1 : .7
        spot = t.burst ? 0 : spot + 1
        stood = 0
      } else if (stops && stood > SEATED) {
        burst = .5
        part = 0
      }
    } else if (released) spot = 0
    const home = t.on && stood > GATHER && stood < SEATED, call = +(home || tense), want = +(!t.on || stood > GATHER)
    whole += (want - whole) * (1 - Math.exp(-dt / (want > whole ? t.on ? .05 : .9 : .035)))
    // Many a tension leads nowhere. Only a rising build or a held breath closes the body completely.
    shut += ((tense ? near || t.hush > .5 ? 1 : .55 : 0) - shut) * (1 - Math.exp(-step / (tense ? 2.4 : .7)))
    tear += ((t.on ? 1 : tense ? 0 : smooth(back)) - tear) * (1 - Math.exp(-step / (tense ? 1.6 : 1.1)))
    if (t.reset) { whole = tear = 1; shut = 0 }
    if (t.burst) shut = 0
    // Now and then the snare opens the whole skin by a hand's breadth. It needs a moment to get there.
    const swell = stops && !t.on && !(tense && shut > .6) && ++snares % 4 === 0 ? 1 : 0
    if (swell || burst) hang = 0
    if (stops) stop = 0
    stop += step
    const stopped = t.still && hang * spb > .05 && stop < (t.on ? .7 : .52) && !(t.on && stood < SEATED), quick = home || !stopped && stop < .95
    const g = glided(glide)
    glide += step
    orbit += side * dt * (tense ? .03 : .05) + side * (t.on ? 1.7 : 1.05) * spb * (glided(glide) - g)
    shot += step
    if (!stopped) {
      age += dt * v.pace * (1 + .8 * t.pressure)
      // The storm runs in gusts: the drop is the longest one, every kick is a short one.
      rush += dt * v.pace * (t.on ? .5 + 1.4 * Math.exp(-2.2 * t.birth) + .6 * Math.exp(-7 * kick) : .13)
    }
    return {
      ...t, tense, cut, setup, side, orbit, shot, u: Math.min(1, shot / 8), age, back,
      blow, blows, swell, burst, part, stopped, call, spot, whole, shut, tear, rush,
      /** How hard the seats pull (1/s), and how long the way home takes (1/s). */
      grip: home ? 46 : quick ? 32 : tense ? 9 : back < 1 ? 3.5 : 20, home: home ? 14 : quick ? 10 : back < 1 ? .55 : 3.2,
      hang: 1.35 * spb, returns: quick && !home, bare: Math.max(+stopped, t.on ? .3 + .7 * Math.exp(-1.1 * stood) : 0),
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
