// ШОРОХ · the cutting room. Broken time, gestures, doubles and cuts. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { between, CAGE, HAND, PAIR, stance, type Stance } from './forms'
import { SWEEP, type Setup } from './shots'

export type Drive = ReturnType<ReturnType<typeof pelagiaMotion>>
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number }
/** One phrase: a form, a set-up, its key poses in order, and a punch-in on the third weight. */
type Phrase = readonly [form: number, setup: Setup, poses: readonly number[], punch?: number]

// Every pairing was picked by eye. Both lists have an odd length, so each round is the mirror image of the last one.
const REST: readonly Phrase[] = [
  [HAND, 'trunks', [0, 6, 2, 4]], [CAGE, 'below', [0, 2, 1, 5]], [PAIR, 'colossus', [0, 5, 1, 2]], [HAND, 'macro', [2, 0, 6, 2]],
  [HAND, 'below', [0, 2, 6, 4]], [PAIR, 'above', [3, 1, 0, 3]], [HAND, 'profile', [6, 0, 1, 2]], [HAND, 'inside', [1, 6, 0, 6]], [PAIR, 'below', [5, 1, 4, 2]],
]
const HOLD: readonly Phrase[] = [
  [HAND, 'colossus', [0, 6, 2, 4]], [CAGE, 'below', [0, 1, 2, 5]], [PAIR, 'colossus', [0, 1, 2, 5], .7], [HAND, 'below', [6, 0, 4, 2]],
  [PAIR, 'above', [1, 3, 0, 1]], [HAND, 'trunks', [0, 6, 2, 4], .7], [PAIR, 'below', [4, 5, 1, 2]], [HAND, 'macro', [2, 6, 0, 4]],
  [HAND, 'inside', [1, 6, 0, 6]], [PAIR, 'colossus', [4, 2, 5, 1]], [HAND, 'profile', [6, 2, 0, 4], .76],
]
const OUTLINE: Phrase = [HAND, 'outline', [5, 0, 1]]
// How far the body is torn apart on each weight. It gathers, shows itself, then breaks.
const LOOSE = { rest: [.5, .3, .14, .1, .22, .42, .66, .6], hold: [.36, .15, .2, .7], birth: [.16, .2, .14, .72] }
const HANG = .045, SNAP = .135, FREEZE = .86, BREATH = 9 // sim s per s, s, beats, beats
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function score() {
  let last = NaN, beat = 0, shift = 0, weight = 0, first = 0, phrase = 0, opened = 0
  let on = false, birth = 9, since = 9, still = 9, hush = 0, tense = false, kick = 0, snare = 0, hat = 0, slot = 0
  let form = HAND, from: Stance = stance(HAND, 0), to: Stance = from, loose = .6, floor = .34, tick = 0
  let setup: Setup = 'trunks', side = 1, orbit = 0, turn = 1, shotBeat = 0, span = 16, punch = 1, sim = 0
  let low = 0, usual = 0, empty = 0, calm = 0, pulse = 0, grace = 0
  let echo = 9, offset: [number, number, number] = [1, 0, 0]
  const kicks = new Float32Array(4).fill(9)
  const pose = () => between(from, to, 1 - (1 - Math.min(1, since / SNAP)) ** 3)

  function cue(next: Phrase, beats: number) {
    const [f, s, list, close] = next
    poses = list
    if (f !== form) from = to = stance(f, list[0])
    form = f
    setup = s
    side = -side
    turn = -turn
    orbit = 0
    shotBeat = beat
    span = beats
    punch = 1
    first = weight
    return close
  }
  // Only the wide shots have the patience for four bars.
  function rest(n: number) {
    const next = REST[n % REST.length]
    return cue(next, next[1] === 'trunks' || next[1] === 'colossus' ? 16 : 8)
  }
  let close: number | undefined, poses: readonly number[] = REST[0][2]

  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const raw = time - last, reset = !(raw >= 0 && raw <= .5) || !!hand?.reset
    const dt = reset ? 0 : raw, step = dt * clamp(sync.bpm || 174, 60, 240) / 60
    last = time
    let cut = reset, capture = false, burst = false
    beat += step
    if (sync.bpm && sync.confidence > .25) {
      // The weight sits on beats 1 and 3. A corrected grid pulls the clock, it never jumps.
      const e = sync.bar * 4 - shift - beat, wrapped = e - 2 * Math.round(e / 2)
      beat += clamp(wrapped * (1 - Math.exp(-dt * 6)), -.6 * step, .6 * step)
    }

    // The admitted reveal owns the gesture. Its first rising frame is the downbeat, wherever the grid was.
    const rising = p.uOpen > opened && !on, falling = p.uOpen < opened && on
    opened = p.uOpen
    if (rising) {
      on = true
      beat = 2 * Math.ceil(beat / 2 - .01)
      weight = beat / 2
      shift = ((Math.round(sync.bar * 4) % 2) + 2) % 2
      birth = since = 0
      still = echo = 9
      phrase = 0
      from = [2.5, .5, .5, .95, .1, .9, 0, -.5, 0, .1]
      close = cue(HOLD[0], 8)
      form = HAND
      to = stance(HAND, 0)
      loose = LOOSE.birth[0]
      tense = false
      burst = cut = true
    } else if (falling) {
      on = false
      loose = 1
      phrase += 1
    }
    const k = reset ? 0 : v.kick, s = reset ? 0 : v.snare, h = reset ? 0 : v.hats
    // When the bass falls below its own average the wood holds its breath, for two bars at most. Tuned on real drops:
    // one breath before the drop, none on a bass line that swells within the bar.
    const bass = reset ? 0 : v.bass
    low += (bass - low) * (1 - Math.exp(-dt * 3))
    usual += (bass - usual) * (1 - Math.exp(-dt / 8))
    empty = low > .95 * usual || on ? 0 : empty > 0 || (low < .72 * usual && usual > .2 && calm > 24) ? empty + step : 0
    calm = empty ? 0 : calm + step
    const held = empty > .5 && empty < BREATH ? 1 : 0
    hush += ((on ? 0 : Math.max(held, smooth((v.build - .42) / .3))) - hush) * (1 - Math.exp(-dt * (on ? 40 : 8)))
    // The bass is back before the drop is admitted: the outline fills with flesh and waits, it does not cut away.
    grace = hush > .4 ? 4 : empty ? 0 : Math.max(0, grace - step)
    const tight = grace > 0 && !on

    // Beats 1 and 3: the whole body goes to its next key pose.
    const w = Math.floor(beat / 2 + 1e-6), count = Math.floor(beat + 1e-6), caught = tight && !tense && count > pulse
    pulse = count
    if ((w > weight || caught) && !reset) {
      weight = w
      const n = weight - first
      const over = on ? n * 2 >= span : n * 2 >= span || falling
      if (tight !== tense) {
        tense = tight
        if (tight) close = cue(OUTLINE, 64)
        else close = rest(++phrase)
        cut = true
      } else if (over && !tight) {
        phrase++
        close = on ? cue(HOLD[phrase % HOLD.length], 8) : rest(phrase)
        cut = true
      } else if (close && on && n === 2) {
        punch = close
        cut = true
      }
      const i = weight - first
      from = pose()
      to = stance(form, poses[(i + (on ? Math.floor(phrase / HOLD.length) : 0)) % poses.length])
      const table = on ? (phrase ? LOOSE.hold : LOOSE.birth) : LOOSE.rest
      loose = tight ? .04 : Math.max(table[i % table.length], setup === 'inside' ? .6 : 0) * (form === CAGE ? .45 : 1) // thin ribs tear sooner than a palm
      since = 0
      // Leave the pose we are about to abandon hanging in the air.
      if ((on && i === 1) || (!on && !tight && i === 4)) {
        capture = true
        echo = 0
        offset = [side * (.95 + .15 * (phrase % 3)), -.05, -.35 + .3 * (phrase % 2)]
      }
    }
    if (k >= .45 && k - kick > .13) {
      slot = (slot + 1) % kicks.length
      kicks[slot] = 0
    }
    if (s >= .5 && snare < .5 && birth > .6 && still > FREEZE + .2) still = 0
    if (h >= .5 && hat < .5) tick++
    kick = k
    snare = s
    hat = h

    // Integrate the broken clock in fixed slices: the same picture at 30 and 60 frames a second.
    let advance = 0
    const slices = Math.ceil(dt * 240 - 1e-6), d = slices ? dt / slices : 0, db = slices ? step / slices : 0
    for (let i = 0; i < slices; i++) {
      const frozen = still < FREEZE
      const drift = tense ? .1 : on ? .045 : .035
      orbit = clamp(orbit + turn * d * (drift + (frozen ? (on ? 2.1 : 1.15) * Math.sin(Math.PI * still / FREEZE) ** 2 : 0)), -SWEEP, SWEEP)
      still += db
      if (frozen) continue
      let rate = tense ? .02 : HANG
      if (birth < .4) rate = 5.2
      else rate += (on ? 8.4 : 4) * smooth(since / .02) * (1 - smooth((since - .1) / .13)) * (tense ? .4 : 1)
      if (!on && opened > 0) rate = Math.max(rate, 1.5)
      let hit = 9
      for (let j = 0; j < kicks.length; j++) hit = Math.min(hit, kicks[j] += d)
      rate += 2.2 * (1 - smooth((hit - .04) / .1)) * (tense ? .2 : 1)
      since += d
      birth += d
      echo += db
      advance += rate * d * v.pace
    }
    sim += advance
    const want = on ? .05 : tense ? .36 : .3 + .1 * hush
    floor += (want - floor) * (1 - Math.exp(-dt * (on ? 60 : 1.6)))
    return {
      cut, capture, burst, reset, advance, sim, on, hush, tense, floor, loose, form, tick, kicks, beat, weight,
      stance: pose(), setup, side, orbit, punch, echo, offset, still: still < FREEZE,
      u: clamp((beat - shotBeat) / span, 0, 1), birth, phrase,
      open: p.uOpen, pressure: p.uPressure, flutter: p.uFlutter,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
