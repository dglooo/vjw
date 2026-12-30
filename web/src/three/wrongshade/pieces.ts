// ЧУЖАЯ ТЕНЬ · what is left of a plaster body when a shadow goes through it. Twelve pieces a body, each on its own closed path.
import type { P3 } from './shots'

export const CELLS = 12, STRIDE = 20 // numbers of one piece on its way to the shader
export const REACH: readonly P3[] = [[1, 1, 1], [.56, 1.01, .56], [1.01, 1.01, 1.01]] // half the box round each body
const PULL = 13, DRAG = 3.2 // units per s², per s
type Vec = [number, number, number]
type Quat = readonly [number, number, number, number]
const inside = [
  () => true,
  (x: number, y: number, z: number) => Math.hypot(x, z) < .27 * (1 - y),
  (x: number, y: number, z: number) => Math.hypot(x, y, z) < 1,
]
export const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
export const about = (axis: P3, angle: number): Quat => {
  const s = Math.sin(angle / 2) / Math.hypot(...axis)
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]
}
const spun = ([x, y, z, w]: Quat, v: P3): Vec => {
  const a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]
}
/** A piece of the body in the middle of its flight: where it is and how far it has turned. */
export interface Hit { since: number; home: number; push: P3 } // s since the blow, 0…1 of the way back, where the blow went

export function pieces() {
  let seed = 11
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) >>> 8) / 2 ** 24
  const seeds = Array.from({ length: CELLS }, (_, i): Vec => [(i % 2 - .5) * .9 + .7 * (rnd() - .5), ((i >> 1) % 3 - 1) * .66 + .5 * (rnd() - .5), ((i / 6 | 0) - .5) * .9 + .7 * (rnd() - .5)])
  const lot = seeds.map(() => [rnd() - .5, rnd(), rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5, rnd()])
  const N = 18
  const boxes = REACH.map((reach, b) => {
    const at = seeds.map(s => s.map((x, i) => x * reach[i])), low = seeds.map((): Vec => [9, 9, 9]), high = seeds.map((): Vec => [-9, -9, -9])
    for (let i = 0; i < N ** 3; i++) {
      const p = [i % N, (i / N | 0) % N, i / N / N | 0].map((k, a) => ((k + .5) / N * 2 - 1) * reach[a])
      if (!inside[b](p[0], p[1], p[2])) continue
      let who = 0, best = 9e9
      at.forEach((s, j) => { const d = (s[0] - p[0]) ** 2 + (s[1] - p[1]) ** 2 + (s[2] - p[2]) ** 2; if (d < best) { best = d; who = j } })
      p.forEach((x, a) => { low[who][a] = Math.min(low[who][a], x - 1.6 / N); high[who][a] = Math.max(high[who][a], x + 1.6 / N) })
    }
    return low.map((l, j) => ({ low: l, high: high[j], pivot: l.map((x, a) => (x + high[j][a]) / 2) as Vec, there: l[0] < 9 }))
  })
  const data = new Float32Array(3 * CELLS * STRIDE)
  /** Lays body `b` down from row `row` on and returns the next free row. */
  function lay(row: number, b: number, at: P3, turn: Quat, size: number, hit?: Hit) {
    if (!size) return row
    const put = (p: P3, q: Quat, pivot: P3, low: P3, high: P3, cell: number) => data.set([...p, size, ...q, ...pivot, ...low, ...high, b, cell, 0], STRIDE * row++)
    const r = REACH[b]
    if (!hit || hit.since < 0 || hit.home >= 1) {
      put(at, turn, [0, 0, 0], [-r[0], -r[1], -r[2]], r, -1)
      return row
    }
    const back = hit.home * hit.home * (3 - 2 * hit.home)
    boxes[b].forEach(({ low, high, pivot, there }, i) => {
      if (!there) return
      const [a, c, d, e, f, g, k] = lot[i], out = spun(turn, pivot), start = out.map((x, j) => at[j] + x * size)
      const rest = .42 * size * Math.min(high[0] - low[0], high[1] - low[1], high[2] - low[2])
      const speed = [0, 1, 2].map(j => ([3.4, 4.2, 3][j] * out[j] + [2 * a, 1.6 * c, 1.6 * d][j] + hit.push[j] * (.6 + .8 * k)) * size * 1.5)
      const y = (t: number) => start[1] + speed[1] * (1 - Math.exp(-DRAG * t)) / DRAG - PULL * t * t / 2
      // It lands once and lies where it fell: a stone of this size does not jump.
      let t = hit.since
      if (y(t) < rest) {
        let lo = 0, hi = t
        for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2; if (y(m) < rest) hi = m; else lo = m }
        t = lo
      }
      const run = (1 - Math.exp(-DRAG * t)) / DRAG, k1 = 1 - back
      const p: Vec = [start[0] + k1 * speed[0] * run, start[1] + k1 * (y(t) - start[1]), start[2] + k1 * speed[2] * run]
      put(p, times(about([e, f, g + .01], k1 * (3 + 6 * k) * run * 1.6), turn), pivot, low, high, i)
    })
    return row
  }
  return { seeds, data, lay }
}
