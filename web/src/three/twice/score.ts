// ДВА ВРЕМЕНИ · the cutting room. The broken clock of ШОРОХ, and one gesture seen at three moments. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { POSES, type Key } from './poses'
import type { Setup } from './shots'

type Scene = readonly [setup: Setup, keys: readonly Key[], alive?: 'past' | 'future']
// Every pairing was picked by eye.
const REST: readonly Scene[] = [
  ['flood', ['still', 'arch', 'reach', 'fall']], ['hand', ['clench', 'open', 'wilt', 'claw']], ['birches', ['still', 'fling', 'fold', 'arch']],
  ['throat', ['still', 'bare', 'turn', 'bare']], ['boot', ['lift', 'stomp']], ['above', ['arch', 'fold', 'fling', 'sink']], ['behind', ['fold', 'arch', 'sink', 'reach'], 'future'],
]
const HOLD: readonly Scene[] = [
  ['swap', ['still', 'arch', 'fling', 'fold', 'fall']], ['hand', ['clench', 'open', 'wilt', 'open', 'claw']], ['arch', ['fold', 'arch', 'reach', 'fall']],
  ['boot', ['lift', 'stomp'], 'past'], ['birches', ['fold', 'fling', 'arch', 'reach']], ['behind', ['fold', 'arch', 'sink', 'reach'], 'future'], ['above', ['fold', 'fling', 'arch', 'coil']],
  ['throat', ['turn', 'bare', 'still', 'arch']], ['arch', ['sink', 'fling', 'fold', 'arch'], 'past'],
]
const HUSH: Scene = ['line', ['bare', 'still']] // upright: on all fours it would be a beast
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const out = (x: number) => 1 - (1 - clamp(x, 0, 1)) ** 3

export function score() {
  const broken = clock()
  let last = NaN, weight = NaN, scene = REST[0], count = 0, since = 9, apart = 0, full = 1, quiet = 0
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last
    last = time
    const next = t.tense ? HUSH : t.on ? HOLD[t.phrase % HOLD.length] : REST[t.phrase % REST.length]
    if (t.cut && next !== scene || t.burst || t.reset) {
      scene = next
      count = since = 0
    } else if (t.weight !== weight) {
      count++
      since = 0
    }
    weight = t.weight
    if (!t.still) since += dt * v.pace
    apart += ((t.still && !t.tense ? 1 : 0) - apart) * (1 - Math.exp(-dt * (t.still ? 8 : 14)))
    // The bass leaves long before the drop, and both times follow it back towards the body. The last breath takes them in
    // altogether and keeps them until the drop is there.
    full = t.reset ? 1 : Math.max(p.uPressure, full * Math.exp(-dt / 2.5))
    const drain = t.on ? 0 : 1 - smooth(full / .35)
    quiet = t.reset ? 0 : quiet + ((t.on ? 0 : t.tense ? 1 : t.hush) - quiet) * (1 - Math.exp(-dt * (t.on ? 40 : 9)))
    // The body snaps from one key pose to the next. The past it had slams into it, the new one is torn out behind.
    const snap = t.on ? .15 : .24, pulled = (1 - quiet) * (1 - .55 * drain)
    const body = count + out(since / snap) + .05 * (1 - Math.exp(-since)), tail = count - 1 + out(since / (.6 * snap))
    // The future leaves during the pause and waits in the next pose. The body lands in it.
    const phase = clamp(t.beat / 2 - t.weight, 0, 1), lead = Math.max(body, count + 1 + smooth((phase - .28) / .4))
    return {
      ...t, setup: scene[0], keys: scene[1].map(k => POSES[k]), only: scene[2], count, since, apart,
      phase, drain, hush: quiet, body, tail: body + (tail - body) * pulled, lead: body + (lead - body) * pulled,
      // At the drop both times swing half a turn around the body and stretch through the wood.
      swing: t.on && !t.phrase ? Math.PI * smooth(t.birth / .75) : 0,
      reach: t.on ? (t.phrase ? 0 : 3.6 * Math.exp(-1.2 * t.birth)) + .25 + .6 * Math.exp(-3.5 * since) : .12,
      inside: t.on && !t.phrase ? smooth(t.birth / .05) * (1 - smooth((t.birth - .22) / .3)) : 0,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
