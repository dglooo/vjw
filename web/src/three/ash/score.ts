// ПЕПЕЛ · the cutting room. The broken beat of ШОРОХ, and the clock of the wood, which runs both ways. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import type { Setup } from './shots'

/** A set-up and its blows, one for each weight (beats 1 and 3): how many seconds of ruin. 0 leaves the wood alone. */
type Scene = readonly [setup: Setup, blows: readonly number[]]
// Every pairing was picked by eye. In the quiet a tree has a whole bar to fall, to stop, to come back and to stand.
const REST: readonly Scene[] = [
  ['rows', [.75, 0, 1.15, 0]], ['macro', [.34, 0, .5, 0]], ['crown', [1, 0, 1.3, 0]], ['skin', [.5, 0, .85, 0]],
  ['above', [.8, 0, 1.2, 0]], ['crowd', [0, 0, .9, 0]], ['drift', [.5, 0, .8, 0]],
]
const HOLD: readonly Scene[] = [
  ['burst', [2.2, 0, 1.4, 1.6]], ['rows', [1.3, .8, 1.5, 1]], ['macro', [.45, .3, .6, .36]], ['above', [1.3, .8, 1.4, 1]], ['skin', [1.1, .7, 1.2, .9]],
  ['crowd', [.9, .7, 1.2, 1]], ['crown', [1.4, 1, 1.5, 1.2]], ['drift', [1.1, .7, 1.2, .8]], ['burst', [1.5, .9, 1.6, 1.2]],
]
const HUSH: readonly Scene[] = [['whole', [0]], ['crowd', [0]], ['whole', [0]], ['rows', [0]]] // eight beats each, while the drop keeps us waiting
// In beats: how long the snare stops the ash, how long the way home takes, and when it starts without a snare.
const REST_TIME = { stop: .8, home: 1.05, wait: 1.9 }, HOLD_TIME = { stop: .42, home: .5, wait: 1.35 }
const FREEZE = .86 // beats, as long as ШОРОХ holds its breath: the lens glides on
const STAY = 3.1 // beats the first cloud of the drop hangs before time may turn
const GATHER = 6 // beats the ash needs to come home after the drop
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const glided = (x: number) => { const q = clamp(x, 0, FREEZE); return q / 2 - Math.sin(2 * Math.PI * q / FREEZE) * FREEZE / (4 * Math.PI) }

export function score() {
  const broken = clock()
  let last = NaN, weight = NaN, scene = REST[0], count = -1, shot = 0, side = 1
  let tau = 0, start = 0, peak = 0, since = 9, beats = 9, stay = 0, home = -1, level = 0, stop = 0, still = false, strike = 0
  let base = 0, full = 1, quiet = 0, orbit = 0, glide = 9, on = false, gather = false, rise = 0, near = false, wait = 0, lull = 0
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    // The next place shows itself whole just before the beat, and the beat breaks it.
    const n = t.phrase + (t.on && t.u > .95 ? 1 : 0), released = on && !t.on && !t.reset
    const struck = t.burst || t.weight !== weight
    weight = t.weight
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || t.on) near = !t.on && v.build > (near ? .14 : .28)
    // Just before a drop the signs may fail for a bar or two: a fill, a voice. The wood holds its breath, in the same picture.
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    const tense = sign || wait > 0 && lull < 8 && !t.on && !t.reset, waited = wait > 0 && !tense
    wait = tense ? wait + +sign * step : 0
    const next = tense ? HUSH[Math.floor(wait / 8) % HUSH.length] : t.on ? HOLD[n % HOLD.length] : !released && t.cut && (!gather || home >= 1) || t.reset || waited ? REST[n % REST.length] : scene
    const cut = t.reset || t.burst || next !== scene
    if (cut) {
      scene = next
      count = t.reset ? 0 : -1
      shot = tau = start = peak = orbit = 0
      since = beats = 9
      home = -1
      stop = 0
      side = -side
      gather = false
    }
    if (released && !cut) { // the drop is over: the ash comes home, and the whole wood stands quiet until the phrase ends
      scene = [scene[0], [0]]
      home = stop = 0
      level = tau
      gather = true
    }
    // The bass leaves long before the drop. The wood follows it home, and a single deep hit still breaks it.
    full = t.reset ? 1 : Math.max(p.uPressure, .6 * v.bass, full * Math.exp(-dt / 2.5))
    const drain = t.on ? 0 : 1 - smooth(full / .35), time_ = t.on ? HOLD_TIME : REST_TIME
    quiet = t.reset || t.burst ? 0 : quiet + ((t.on ? 0 : tense ? 1 : t.hush) - quiet) * (1 - Math.exp(-dt * (t.on ? 40 : 7)))
    on = t.on
    if (struck && !t.reset) {
      const blow = scene[1][++count % scene[1].length] * (1 - .8 * drain) * (1 - quiet)
      if (blow > .06) {
        start = tau
        peak = Math.max(blow, tau)
        since = beats = 0
        stay = t.burst ? STAY : 0
        rise = t.burst ? .15 : .055 // the first one is seen running to the horizon
        home = -1
        stop = 0
        strike++
      }
    }
    // The snare stops the ash where it hangs. The lens does not stop.
    if (t.still && !still) {
      glide = 0
      if (home < 0 && tau > 0) stop = time_.stop
    }
    still = t.still
    beats += step
    if (stop > 0) {
      stop -= step
      if (stop <= 0 && beats >= stay) {
        home = 0
        level = tau
      }
    } else if (home < 0) {
      since += dt * v.pace
      tau = start + (peak - start) * (1 - Math.exp(-since / rise)) + .16 * peak * (1 - Math.exp(-since / 1.1))
      if (tau > 0 && beats > Math.max(stay, time_.wait)) {
        home = 0
        level = tau
      }
    } else {
      // Then time runs back: slowly at first, and it shuts like a door.
      home = Math.min(1, home + step / (gather ? GATHER : time_.home))
      tau = level * (1 - home ** 2.4)
    }
    // Left alone, the time of this wood runs backwards. The nearer the drop, the faster.
    if (stop <= 0) base -= dt * v.pace * (t.on ? .22 : .36 + 1.6 * drain * (1 - quiet) + 3.2 * quiet * (1 - quiet) + (gather ? 3 * Math.sin(Math.PI * home) : 0))
    const g = glided(glide)
    glide += step
    orbit += (side * (dt * (tense ? .05 : t.on ? .06 : .045)) + side * (t.on ? 1.9 : 1.15) * spb * (glided(glide) - g))
    shot += step
    return {
      ...t, tense, cut, setup: scene[0], side, orbit, shot, u: Math.min(1, shot / 8), tau, strike, drain, quiet, stopped: stop > 0, homeward: home >= 0 && home < 1,
      age: base + tau, away: t.on ? .24 : .2 * (1 - .8 * drain) * (1 - quiet),
      // The last crack in the wood closes. A hair of it stays until the drop.
      crack: tense ? .32 + .68 * Math.exp(-shot / 2.6) : 1,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
