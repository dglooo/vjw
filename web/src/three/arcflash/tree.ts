// РАЗРЯД · how a bolt finds its way. Crooked paths by uneven midpoint displacement, forks on forks, all from one seed.
import { COPPER, STEEL, type P3 } from './shots'

export type Form = 'strike' | 'crown' | 'lens' | 'web' | 'channel'
/** One segment: from xyz, power · to xyz, power · when the leader comes by (0…1), 1 = a fork that may die back, how far along that fork, its phase. */
export const STRIDE = 12, MOST = 24000, LAMPS = 8
/** Where the spheres and the lens are when it strikes. */
export interface Place { a: number; b: number; eye: P3; ahead: P3; side: number }
type V = [number, number, number]
type Bend = (t: number) => P3
const add = (a: P3, b: P3, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const size = (a: P3) => Math.hypot(...a)
const unit = (a: P3): V => add([0, 0, 0], a, 1 / (size(a) || 1))
const cross = (a: P3, b: P3): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const GOLDEN = 2.399963

export function bolts() {
  const data = new Float32Array(MOST * STRIDE), lamps = new Float32Array(LAMPS * 8)
  let seed = 1, count = 0, fine = 1, trunks: V[][] = []
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const signed = () => 2 * rand() - 1

  function path(a: P3, b: P3, steps: number, sway: number, bend?: Bend) {
    const p: V[] = []
    p[0] = [0, 0, 0]
    p[steps] = [0, 0, 0]
    const d = add(b, a, -1), len = size(d), along = unit(d)
    let amp = sway * len
    for (let step = steps / 2; step >= 1; step /= 2, amp *= .57) for (let i = step; i < steps; i += 2 * step) {
      const k = .5 + .17 * signed(), kick: V = [signed(), signed(), signed()]
      const back = kick[0] * along[0] + kick[1] * along[1] + kick[2] * along[2]
      p[i] = add(add(add([0, 0, 0], p[i - step], 1 - k), p[i + step], k), add(kick, along, -.7 * back), amp)
    }
    return p.map((q, i) => add(add(add(a, d, i / steps), q), bend ? bend(i / steps) : [0, 0, 0]))
  }

  /** `at` when the leader enters and leaves it, `fork` = tier 0: none; else its phase and how far along the fork it starts. */
  function limb(a: P3, b: P3, power: number, tip: number, sway: number, at: readonly [number, number], tier = 0, fork = [0, 0], bend?: Bend, spread = 1) {
    const len = size(add(b, a, -1)), steps = 2 ** Math.min(8, Math.max(2, Math.round(Math.log2(len * fine / (tier ? .017 : .0135))))), p = path(a, b, steps, sway, bend)
    if (count + steps > MOST) return p
    const far = (t: number) => fork[1] + (1 - fork[1]) * t, when = (t: number) => at[0] + (at[1] - at[0]) * t
    let q = power
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps, next = power * (1 + (tip - 1) * t) * (1 + .05 * signed())
      data.set([...p[i], q, ...p[i + 1], next, when(i / steps), +(tier > 0), far(i / steps), fork[0]], count++ * STRIDE)
      q = next
    }
    if (!tier) trunks.push(p)
    if (tier > 2) return p
    // Few long forks, many short ones; every fork leans the way the bolt runs.
    const forks = Math.round(len * [17, 11, 9][tier] * spread)
    for (let j = 0; j < forks; j++) {
      const i = Math.min(steps - 2, 1 + Math.floor(steps * (j + rand()) / forks)), t = i / steps
      const ahead = unit(add(p[Math.min(steps, i + 6)], p[Math.max(0, i - 6)], -1)), out = unit(cross(ahead, [signed(), signed(), 1.7 * signed()]))
      const turn = .4 + .75 * rand(), long = tier ? len * (.12 + .42 * rand() ** 1.6) * (1.15 - .6 * t) : j % 5 === 2 ? .55 + .6 * rand() : .1 + .42 * rand() ** 2
      const end = add(add(p[i], ahead, long * Math.cos(turn)), out, long * Math.sin(turn))
      const strong = power * (1 + (tip - 1) * t) * (tier ? .3 + .4 * rand() : (.17 + .27 * rand()) * (long > .5 ? 1.45 : 1))
      if (strong > .012) limb(p[i], end, strong, .16, .16, [when(t), Math.min(1, when(t) + .3 * long)], tier + 1, tier ? [fork[0], far(t)] : [rand(), 0])
    }
    return p
  }

  /** Draws one bolt. The same seed and place give the same bolt. */
  return {
    data, lamps,
    draw(form: Form, from: number, { a, b, eye, ahead, side }: Place, density = 1) {
      seed = 1 + Math.abs(Math.floor(from * 7919 + 83539)) % 2147483646
      for (let i = 0; i < 4; i++) rand()
      count = 0
      fine = form === 'lens' || form === 'channel' ? 2.6 : 1 // seen from very near
      trunks = []
      const A: V = [a, 0, 0], B: V = [b, 0, 0]
      const onA = (theta: number, phi: number) => add(A, [Math.cos(theta), Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi)], COPPER * .995)
      const onB = (theta: number, phi: number) => add(B, [-Math.cos(theta), Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi)], STEEL * .995)
      if (form === 'strike') {
        // It stands on the edge of both spheres as the lens sees them.
        const limbOf = (c: V, r: number, pole: number) => {
          const to = add(eye, c, -1), e = unit(to)
          return add(c, unit(add([pole, .12 * signed(), 0], e, -.95 * (pole * e[0] - r / size(to)))), r * .995)
        }
        const start = limbOf(A, COPPER, 1), end = limbOf(B, STEEL, -1)
        const main = limb(start, end, .72, 1.25, .15, [0, 1], 0, [0, 0], undefined, 2 * density), last = main.length - 1
        // Strands plait around the channel and leave loops.
        for (let i = 0; i < 9; i++) {
          const from = Math.floor(rand() * .8 * last), to = Math.min(last, from + Math.floor((.08 + .2 * rand()) * last))
          limb(main[from], main[to], .3 + .3 * rand(), 1, .16, [from / last, to / last], 2, [rand(), 0])
        }
        // Answering leaders fan out from the metal that is about to be hit.
        for (let i = 0; i < 16; i++) {
          const home = i % 4 ? end : start, way = i % 4 ? -1 : 1, long = .22 + .75 * rand() ** 1.5, phi = rand() * 6.28, wide = .5 + .95 * rand()
          limb(home, add(home, [way * Math.cos(wide) * long, Math.sin(wide) * Math.cos(phi) * long, Math.sin(wide) * Math.sin(phi) * long]), .17 + .1 * rand(), .3, .17, [i % 4 ? .7 : .1, 1], 1, [rand(), 0])
        }
      } else if (form === 'crown') {
        for (let i = 0; i < 9; i++) {
          const phi = (i - 4) * .27 + .1 * signed(), n: V = [Math.sin(phi), Math.cos(phi), side * (.12 + .16 * signed())], root = add(A, unit(n), COPPER * .995), long = (.75 + .75 * rand()) * (1 - .06 * Math.abs(i - 4)), curl = .3 * signed()
          limb(root, add(root, unit([n[0] * 1.15 + .2 * signed(), n[1], n[2] + .25 * signed()]), long), i % 2 ? .5 : .85, .2, .13, [0, 1], 0, [0, 0], t => [curl * t * t, 0, 0], .8 * density)
        }
      } else if (form === 'lens') {
        const root = add(B, unit(add(eye, B, -1)), STEEL * .995), right = unit(cross(ahead, [0, 1, 0]))
        const past = (z: number, x: number, y: number) => add(add(add(eye, ahead, z), right, x), [0, 1, 0], y)
        limb(root, past(-.2, .1, -.12), .62, .8, .1, [0, 1], 0, [0, 0], undefined, .7 * density)
        for (let i = 0; i < 5; i++) {
          const phi = i * GOLDEN + rand(), home = add(B, unit(add(add(eye, B, -1), [0, 1.2 * Math.cos(phi), 1.2 * Math.sin(phi)])), STEEL * .995)
          limb(home, past(.55 + .4 * rand(), .8 * Math.cos(phi), .55 * Math.sin(phi)), .3 + .2 * rand(), .35, .13, [.1, 1], 0, [0, 0], undefined, .45 * density)
        }
      } else if (form === 'web') {
        const arcs = 18, paths: V[][] = []
        for (let i = 0; i < arcs; i++) {
          const theta = .12 + .95 * Math.sqrt(i / arcs), phi = i * GOLDEN + .3 * signed(), out = .85 * theta * theta + .06
          paths.push(limb(onA(theta, phi), onB(theta, phi), .62 - .25 * i / arcs, 1, .055, [0, 1], 0, [0, 0], t => [0, Math.cos(phi) * out * Math.sin(Math.PI * t), Math.sin(phi) * out * Math.sin(Math.PI * t)], .2 * density))
        }
        // Every arc feels for its neighbours.
        for (let i = 0; i < 46 * density; i++) {
          const one = paths[Math.floor(rand() * arcs)], t = .12 + .7 * rand(), p = one[Math.floor(t * (one.length - 1))]
          let best = p, near = 9
          for (const other of paths) {
            const q = other[Math.floor((t + .07 * signed()) * (other.length - 1))], d = size(add(q, p, -1))
            if (other !== one && d < near && d > .06) [best, near] = [q, d]
          }
          limb(p, best, .2 + .12 * rand(), .8, .15, [t, 1], 2, [rand(), 0])
        }
      } else {
        for (let i = 0; i < 12; i++) {
          const phi = i * GOLDEN, wide = .13 + .27 * ((i * .618) % 1), twist = 2.2 * (i % 2 ? 1 : -1)
          limb(onA(.06, phi), onB(.06, phi), .3 + .3 * rand(), 1, .045, [0, 1], 0, [0, 0], t => {
            const r = wide * Math.min(1, Math.sin(Math.PI * t) * 2.2)
            return [0, r * Math.cos(phi + twist * t), r * Math.sin(phi + twist * t)]
          }, .28 * density)
        }
      }
      // Eight straight lamps stand in for the light of the whole thing.
      const each = Math.max(1, Math.floor(LAMPS / trunks.length))
      lamps.fill(0)
      for (let i = 0; i < LAMPS; i++) {
        const p = trunks[Math.floor(i / each) % trunks.length], k = i % each, spot = (t: number) => p[Math.round(t * (p.length - 1))]
        lamps.set([...spot(k / each), 1 / LAMPS, ...spot((k + 1) / each), 1 / LAMPS], i * 8)
      }
      return count
    },
  }
}
