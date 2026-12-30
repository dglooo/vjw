// ВОЛОСЫ · the cutting room. The broken beat of ШОРОХ, and what it does to the weight of the hair. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import type { Pull } from './comb'
import type { Setup } from './shots'

// Every order was picked by eye. In the wood nobody knows whose hair it is.
const REST: readonly Setup[] = ['aisle', 'macro', 'well', 'mirror', 'skein', 'glass']
const HOLD: readonly Setup[] = ['hill', 'crown', 'eclipse', 'nape', 'side', 'double', 'above']
/** What a weight (beats 1 and 3) of the hold does to the crown, m/s: to the side, up, round, outwards. */
type Gesture = readonly [aside: number, up: number, round: number, out: number]
const BURST: Gesture = [0, 14, 0, 62]
const GESTURES: readonly Gesture[] = [[0, 30, 0, 70], [190, -50, 0, 0], [-210, -60, 0, 0], [0, -120, 0, 30], [210, 0, 0, 0], [-190, -90, 0, 0], [0, 0, 170, 20], [-160, 40, 0, 40]]
const FREEZE = .86 // beats, as long as ШОРОХ holds its breath: the lens glides on
const SINK = 7 // beats until the hair hangs again
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const glided = (x: number) => { const q = clamp(x, 0, FREEZE); return q / 2 - Math.sin(2 * Math.PI * q / FREEZE) * FREEZE / (4 * Math.PI) }

export function score() {
  const broken = clock()
  let last = NaN, weight = NaN, setup: Setup = REST[0], shot = 0, side = 1, orbit = 0, glide = 9, count = 0
  let on = false, near = false, wait = 0, lull = 0, sink = 1, back = false, gap = 0
  let gesture: Gesture = [0, 0, 0, 0], age = 9, fall = 0, still = false, phase = 0, tick = 0, ticked = 9
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || t.on) near = !t.on && v.build > (near ? .14 : .28)
    // Just before a drop the signs may fail for a bar or two: a fill, a voice. The curtain stays shut.
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    // First the hair of the drop has to hang again, whatever the music does.
    if (released) sink = 0
    else sink = Math.min(1, sink + step / SINK)
    const tense = (sign || wait > 0 && lull < 8) && !t.on && !t.reset && sink >= 1, waited = wait > 0 && !tense
    wait = tense ? wait + +sign * step : 0
    const next = tense ? 'slit' : t.on ? HOLD[t.phrase % HOLD.length] : sink < 1 && !t.reset ? setup : struck && HOLD.includes(setup) ? 'aisle' : t.cut && shot > 3 || waited || t.reset ? REST[t.phrase % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (cut) {
      back = !t.on && HOLD.includes(setup) && !t.reset // out of the drop the wood closes in front of us
      setup = next
      shot = orbit = 0
      side = -side
      if (t.on || tense) sink = 1
      gap = .68
    }
    // Many a tension leads nowhere. Only a rising build or a held breath pulls the curtains down to the last line.
    gap += ((near || t.hush > .5 ? 0 : .28) - gap) * (1 - Math.exp(-step / 3))
    on = t.on
    if (struck && !t.reset) {
      const turn = count++ % 2 ? -1 : 1
      if (t.burst) count = 0
      gesture = t.burst ? BURST : t.on ? GESTURES[count % GESTURES.length] : [turn * 8.5, 0, 0, 0]
      age = 0
    }
    // The snare stops the hair in its curve. Then it falls on with its full weight. The lens does not stop.
    if (t.still && !still) glide = 0
    if (!t.still && still) fall = 1
    still = t.still
    const live = t.still ? 0 : dt * v.pace, falling = !t.on && sink < 1
    const advance = t.advance + live * (tense ? .2 : falling ? 1.2 : t.on ? .22 : .32) + live * 2.6 * fall
    fall *= Math.exp(-dt / .16)
    age += advance
    phase += live * (1.4 + 3 * t.pressure)
    if (t.tick !== tick) ticked = 0
    tick = t.tick
    ticked += dt
    const g = glided(glide), e = Math.exp(-age / (t.on ? .42 : .3)), [aside, up, round, out] = gesture
    glide += step
    orbit += side * dt * (tense ? .03 : .05) + side * (t.on ? 1.9 : 1.15) * spb * (glided(glide) - g)
    shot += step
    const hit = Math.min(...t.kicks), jerk = Math.exp(-hit / .06) * Math.sin(Math.min(Math.PI, hit * 26))
    const pull: Pull = t.on
      ? { gravity: 9 * fall, drag: 6, lift: 9 + out * e, whip: [side * aside * e, up * e, 0], swirl: side * round * e, roam: 8, stiff: .5, jerk: [0, -1.1 * jerk, 0] }
      : falling
        ? { gravity: 34 * smooth(sink * 1.7), drag: 5 - 3.4 * sink, lift: Math.max(0, 9 - 15 * sink), whip: [0, 0, 0], swirl: 0, roam: 2, stiff: .5 - .45 * smooth(sink * 1.6 - .6), jerk: [0, 0, 0] }
        : { gravity: 34 * (1 + 1.4 * fall), drag: 1.2, lift: 0, whip: [aside * e * (1 - t.hush), 0, .35 * aside * e], swirl: 0, roam: .7, stiff: .22, jerk: [.05 * jerk * side, .16 * jerk, 0] }
    return {
      ...t, tense, cut, setup, side, orbit, shot, u: Math.min(1, shot / 8), advance, pull, sink, phase, whipped: count % 2 ? -1 : 1, twitch: 1 - Math.exp(-ticked / .025),
      // How far the curtains have come together.
      shut: tense ? 1 - gap : back ? smooth(shot / 5) : 1,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
