// АТЛЕТИКА ЗВУКА · DJ Разряд · how the current finds its way: two fat bundles, and small arcs that jump or creep.
// The crooked paths of РАЗРЯД (three/arcflash/tree.ts), here for any route. Pure logic, no GL.
import type { P3 } from './letters'

/** One step: from xyz, power · to xyz, power · when the leader comes by (0…1), 1 = a fork, how far along that fork, its phase. */
export const STRIDE = 12, GREAT = 8000, SMALL = 420, ARCS = 8, SLOTS = 2 + ARCS, MOST = 2 * GREAT + ARCS * SMALL
/** Where the steps of a slot begin, and how many it may have. Slots 0 and 1 are the bundles. */
export const room = (slot: number) => slot < 2 ? [slot * GREAT, GREAT] as const : [2 * GREAT + (slot - 2) * SMALL, SMALL] as const
type V = [number, number, number]
type Line = Float32Array // x y z x y z …
const { hypot, sin, cos, min, max, round, floor, abs, PI } = Math
export const add = (a: P3, b: P3, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const cross = (a: P3, b: P3): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: P3): V => add([0, 0, 0], a, 1 / (hypot(...a) || 1))
export const far = (a: P3, b: P3) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const at = (l: Line, i: number): V => [l[3 * i], l[3 * i + 1], l[3 * i + 2]]

export function bolts() {
  const data = new Float32Array(MOST * STRIDE), used = new Int32Array(SLOTS)
  let seed = 1, next = 0, end = 0
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, signed = () => 2 * rand() - 1

  /** Crooked by uneven midpoint displacement; both ends stay where they are. */
  function crook(a: P3, b: P3, steps: number, sway: number): Line {
    const p = new Float32Array(3 * steps + 3), len = far(a, b), d = unit(add(b, a, -1))
    let amp = sway * len
    for (let step = steps / 2; step >= 1; step /= 2, amp *= .56) for (let i = step; i < steps; i += 2 * step) {
      const k = .5 + .17 * signed(), x = signed(), y = signed(), z = signed(), back = .7 * (x * d[0] + y * d[1] + z * d[2])
      for (let c = 0; c < 3; c++) p[3 * i + c] = p[3 * (i - step) + c] * (1 - k) + p[3 * (i + step) + c] * k + ([x, y, z][c] - back * d[c]) * amp
    }
    for (let i = 0; i <= steps; i++) for (let c = 0; c < 3; c++) p[3 * i + c] += a[c] + (b[c] - a[c]) * i / steps
    return p
  }
  /** Writes a line, and returns how long it is. `when`: leader time at both ends; `fork`: its phase and how far along it starts. */
  function lay(line: Line, power: number, tip: number, when: readonly [number, number], tier: number, fork: readonly [number, number]) {
    const steps = line.length / 3 - 1
    let q = power, len = 0
    for (let i = 0; i < steps && next < end; i++) {
      const t = (i + 1) / steps, to = power * (1 + (tip - 1) * t) * (1 + (tier ? .06 : .16) * signed()), o = next++ * STRIDE, k = 3 * i
      for (let c = 0; c < 3; c++) {
        data[o + c] = line[k + c]
        data[o + 4 + c] = line[k + 3 + c]
      }
      data[o + 3] = q
      data[o + 7] = q = to
      data[o + 8] = when[0] + (when[1] - when[0]) * i / steps
      data[o + 9] = +(tier > 0)
      data[o + 10] = fork[1] + (1 - fork[1]) * t
      data[o + 11] = fork[0]
      len += hypot(line[k + 3] - line[k], line[k + 4] - line[k + 1], line[k + 5] - line[k + 2])
    }
    return len
  }
  /** Few long forks, many short ones like hair; every fork leans the way the bolt runs. */
  function grow(line: Line, len: number, power: number, tip: number, when: readonly [number, number], tier: number, fork: readonly [number, number], bushy: number) {
    const steps = line.length / 3 - 1, forks = tier > 2 ? 0 : round(len * [16, 12, 7][tier] * bushy)
    for (let j = 0; j < forks; j++) {
      const i = min(steps - 1, 1 + floor((steps - 1) * (j + rand()) / forks)), t = i / steps, p = at(line, i)
      const ahead = unit(add(at(line, min(steps, i + 4)), at(line, max(0, i - 4)), -1)), out = unit(cross(ahead, [signed(), signed(), 1.6 * signed()]))
      const turn = .4 + .75 * rand(), long = tier ? len * (.14 + .4 * rand() ** 1.6) * (1.15 - .6 * t) : j % 6 === 2 ? .4 + .5 * rand() : .05 + .3 * rand() ** 2.4
      const strong = power * (1 + (tip - 1) * t) * (tier ? .35 + .4 * rand() : (.13 + .2 * rand()) * (long > .4 ? 1.5 : 1)), come = when[0] + (when[1] - when[0]) * t
      if (strong > .02) run(crook(p, add(add(p, ahead, long * cos(turn)), out, long * sin(turn)), 2 ** min(6, max(2, round(Math.log2(long / .016)))), .16),
        strong, .16, [come, min(1, come + .3 * long)], tier + 1, tier ? [fork[0], fork[1] + (1 - fork[1]) * t] : [rand(), 0], bushy)
    }
  }
  type Run = [line: Line, power: number, tip: number, when: readonly [number, number], tier: number, fork: readonly [number, number]]
  function run(...[line, power, tip, when, tier, fork, bushy]: [...Run, number]) { grow(line, lay(line, power, tip, when, tier, fork), power, tip, when, tier, fork, bushy) }
  function open(slot: number, from: number) {
    const [start, size] = room(slot)
    seed = 1 + abs(floor(from * 7919 + 83539)) % 2147483646
    for (let i = 0; i < 4; i++) rand()
    next = start
    end = start + size
  }
  /** Steps that are left from the last time have no power. */
  function close(slot: number) {
    const [start] = room(slot), count = next - start
    if (count < used[slot]) data.fill(0, next * STRIDE, (start + used[slot]) * STRIDE)
    const wrote = max(count, used[slot])
    used[slot] = count
    return [start, wrote] as const
  }
  return {
    data,
    /** A bundle along a route of contacts: a thick core, strands that twist round it, split off and rejoin, hair at the edges.
     *  Returns the steps it wrote, and the spine for the lamps. */
    bundle(slot: 0 | 1, from: number, route: readonly P3[], strands: number, bushy: number, girth = 1, bow = 0) {
      open(slot, from)
      const legs = route.slice(1).map((b, i) => [route[i], b, far(route[i], b)] as const), all = legs.reduce((s, l) => s + l[2], 0), spine: V[] = []
      const cores: Run[] = [], twists: Run[] = []
      let gone = 0
      for (const [a, b, len] of legs) {
        const steps = 2 ** min(7, max(4, round(Math.log2(len / .0125)))), core = crook(a, b, steps, .115), out = bow * min(.45, .1 + .3 * len), t0 = gone / all, t1 = (gone + len) / all, d = unit(add(b, a, -1))
        for (let i = 0; i <= steps; i++) core[3 * i + 2] += out * sin(PI * i / steps) // towards the lens: it lights the faces
        for (let i = spine.length ? 1 : 0; i <= 8; i++) spine.push(at(core, i * steps / 8))
        cores.push([core, 1, 1, [t0, t1], 0, [0, 0]])
        const x = unit(cross(d, abs(d[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), y = cross(d, x), wide = girth * min(.13, .035 + .07 * len)
        for (let s = 0; s < strands; s++) {
          const n = min(steps, 64), own = crook([0, 0, 0], [0, 0, 0], n, 0), phase = 2 * PI * (s + .6 * rand()) / strands, twist = (s % 2 ? -1 : 1) * len * (4 + 5 * rand()), beat = 1.2 + 1.6 * rand(), off = rand()
          const rough = crook([0, 0, 0], [0, len, 0], n, .035)
          for (let i = 0; i <= n; i++) {
            const t = i / n, turn = phase + twist * t, r = wide * (.35 + .95 * abs(sin(PI * (beat * t + off)))) * min(1, 5.5 * min(t, 1 - t)), k = 3 * i, m = 3 * round(t * steps)
            for (let c = 0; c < 3; c++) own[k + c] = core[m + c] * .8 + .2 * (a[c] + (b[c] - a[c]) * t + (c > 1 ? out * sin(PI * t) : 0)) + r * (x[c] * cos(turn) + y[c] * sin(turn)) + rough[k] * x[c] + rough[k + 2] * y[c]
          }
          for (let c = 0; c < 3; c++) { own[c] = a[c]; own[3 * n + c] = b[c] }
          twists.push([own, .27 + .3 * rand() ** 2, 1, [t0, t1], 1, [rand(), .02]])
        }
        gone += len
      }
      // The channel comes first: when the room is short, only hair is missing.
      const long = [...cores, ...twists].map(l => lay(...l))
      cores.forEach((l, i) => grow(l[0], long[i], l[1], l[2], l[3], l[4], l[5], bushy))
      twists.forEach((l, i) => grow(l[0], long[cores.length + i], l[1], l[2], l[3], l[4], l[5], .45 * bushy))
      return { wrote: close(slot), spine }
    },
    /** One small arc from metal to metal. */
    arc(slot: number, from: number, a: P3, b: P3, power: number) {
      open(slot, from)
      const steps = 2 ** min(6, max(3, round(Math.log2(far(a, b) / .012))))
      run(crook(a, b, steps, .2), power, 1, [0, 1], 0, [0, 0], .9)
      run(crook(a, b, steps, .26), power * .5, 1, [0, 1], 1, [rand(), 0], .5)
      return close(slot)
    },
    /** Arcs that creep along given lines, away from a contact. */
    creep(slot: number, from: number, lines: readonly (readonly P3[])[], power: number) {
      open(slot, from)
      for (const line of lines) {
        if (line.length < 2) continue
        const n = min(4 * (line.length - 1), 48), p = new Float32Array(3 * n + 3)
        for (let i = 0; i <= n; i++) {
          const s = i / n * (line.length - 1), j = min(line.length - 2, floor(s)), q = add(line[j], add(line[j + 1], line[j], -1), s - j), wild = i % 4 ? .009 : .016
          for (let c = 0; c < 3; c++) p[3 * i + c] = q[c] + (i ? wild * signed() : 0)
        }
        run(p, power * (.7 + .5 * rand()), .35, [0, 1], 1, [rand(), 0], .8)
      }
      return close(slot)
    },
  }
}
