// ТЕНИ · the wood: one trunk, some boughs with their needles, and where the trees stand. Plain arrays, no GL.
import { ray, type P3, type Shot } from './shots'

const { sin, cos, PI, hypot } = Math
export const TREES = 92, NEAR = 12 // the first ones are placed by the shot, the others fill the distance
export const random = (seed: number) => () => { // mulberry32
  let t = seed += 0x6d2b79f5
  t = Math.imul(t ^ t >>> 15, t | 1)
  t ^= t + Math.imul(t ^ t >>> 7, t | 61)
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}
/** Points around and up a trunk, both from 0 to 1. */
export function trunk(sides: number, rows: number) {
  const pos: number[] = [], idx: number[] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) {
    pos.push(i / sides, j / rows, 0)
    if (i && j) { const k = pos.length / 3 - 1, d = sides + 1; idx.push(k - d - 1, k - d, k, k - d - 1, k, k - 1) }
  }
  return { pos: Float32Array.from(pos), idx }
}
/** One bough, a metre long: x goes out, y up. Twigs to both sides, tufts of needles towards their ends, all of it triangles. */
export function bough(seed: number, twigs: number, tufts: number, needles: number, wide: number, sides = 3) {
  const r = random(seed), pos: number[] = [], range = (a: number, b: number) => a + (b - a) * r()
  type V = readonly [number, number, number]
  const add = (a: V, b: V, k: number): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
  const unit = (a: V): V => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
  const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  function stick(a: V, b: V, ra: number, rb: number, sides_ = sides) { // three thin sides, or only one
    const d = unit(add(b, a, -1)), u = unit(cross(d, [.13, .9, .4])), v = cross(d, u), ring = (c: V, k: number, w: number) => add(add(c, u, w * cos(k * 2 * PI / 3)), v, w * sin(k * 2 * PI / 3))
    for (let k = 0; k < sides_; k++) pos.push(...ring(a, k, ra), ...ring(a, k + 1, ra), ...ring(b, k, rb), ...ring(b, k, rb), ...ring(a, k + 1, ra), ...ring(b, k + 1, rb))
  }
  function tuft(at: V, d: V, size: number) {
    const u = unit(cross(d, [.2, .9, .3])), v = cross(d, u)
    for (let i = 0; i < needles; i++) {
      const a = 2.39996 * i + range(0, .6), open = range(.15, 1.05), o = unit(add(add(add([0, 0, 0], d, cos(open)), u, sin(open) * cos(a)), v, sin(open) * sin(a)))
      const from = add(at, d, -size * range(0, .7)), side = unit(cross(o, [r() - .5, r() - .5, r() - .5])), tip = add(from, o, size * range(.7, 1.1))
      pos.push(...add(from, side, wide), ...add(from, side, -wide), tip[0], tip[1] - .08 * size, tip[2])
    }
  }
  const drop = range(.05, .14), bend = range(-.1, .1), axis = (t: number): V => [t, -drop * sin(PI * t * .8) + .13 * t * t, bend * sin(PI * t)]
  for (let i = 0; i < 6; i++) stick(axis(i / 6), axis((i + 1) / 6), .016 * (1 - .13 * i), .016 * (.87 - .13 * i))
  for (let i = 0; i < twigs; i++) {
    const t = .2 + .8 * ((i + r() * .7) / twigs) ** .8, a = axis(t), side = i % 2 ? 1 : -1, l = (.42 - .27 * t) * range(.65, 1.2), turn = range(.5, 1.05) * side, up = range(-.12, .14)
    let from = a, d: V = unit([cos(turn), up, sin(turn)])
    for (let k = 0; k < 3; k++) { // a twig bends towards the light
      const to = add(from, d, l / 3)
      stick(from, to, .005 * (1 - k * .25), .005 * (.75 - k * .25))
      for (let n = 0; n < tufts; n++) if (k || r() > .6) {
        if (!needles) break // a dry one
        const at = add(from, d, l / 3 * r()), o = unit([d[0] + range(-.7, .7), d[1] + range(-.15, .8), d[2] + range(-.7, .7)])
        const end = add(at, o, range(.01, .045))
        if (sides > 1) stick(at, end, .0025, .002, 1)
        tuft(end, o, range(.045, .07))
      }
      from = to
      d = unit([d[0] + .1, d[1] + (needles ? range(-.02, .12) : range(-.3, .1)), d[2] + (needles ? 0 : range(-.3, .3))])
    }
    if (needles) tuft(from, d, .065)
  }
  return Float32Array.from(pos)
}
/** Which boughs a tree has: tree, height (share of the tree), turn, length. Dry ones hang low, the crown of a near tree begins at a third. */
export function boughs(from: number, to: number, each: number, seed: number, low: number, high: number, long: number) {
  const r = random(seed), out: number[] = []
  for (let i = from; i < to; i++) for (let k = 0; k < each; k++) {
    const h = low + (high - low) * ((k + r()) / each) ** 1.5
    out.push(i, h, 2.39996 * k + 6.283 * r(), (1.35 - .85 * h) * (.7 + .7 * r()) * long)
  }
  return Float32Array.from(out)
}
/** Of all boughs only those that the lens can see from here, over the whole shot. Returns how many. */
export function inView(all: Float32Array, trees: Float32Array, s: Shot, wide: number, tall: number, out: Float32Array) {
  const ax = s.at[0] - s.eye[0], az = s.at[2] - s.eye[2], l = Math.hypot(ax, az), up = Math.atan2(s.at[1] - s.eye[1], l)
  let n = 0
  for (let i = 0; i < all.length; i += 4) {
    const t = 8 * all[i], x = trees[t] - s.eye[0], z = trees[t + 1] - s.eye[2], ahead = (x * ax + z * az) / l, off = Math.abs(x * az - z * ax) / l, far = Math.hypot(x, z), reach = 1 + 8 * trees[t + 2] + 1.5
    if (!trees[t + 2] || ahead < .5 || off - reach > ahead * wide || Math.atan2(all[i + 1] * trees[t + 3] - s.eye[1] - reach, far) > up + tall) continue
    out.set(all.subarray(i, i + 4), 4 * n++)
  }
  return n
}
/** Where they stand, also at the sides of a wide stage. Eight numbers a tree: x, z, thickness, height | leaning in x and z, its own number, how fine its bark is. */
export function wood(s: Shot, out: Float32Array, wide = 0) {
  const r = random(s.seed), a = Math.atan2(s.at[0] - s.eye[0], s.eye[2] - s.at[2]), [ax, , az] = ray(a * 180 / PI, 0)
  for (let i = 0; i < TREES; i++) {
    const t = s.trees[i], o = 8 * i, own = r()
    if (t) out.set([t[0], t[1], t[2], t[3] ?? 27, t[4] ?? 0, t[5] ?? 0, own, 1], o)
    else if (i < NEAR) out.set([0, 0, 0, 1, 0, 0, 0, 1], o)
    else { // rows of them, denser far away; the middle stays open for the light
      const far = s.wood[0] + (s.wood[1] - s.wood[0]) * r() ** .8
      let side = (r() * 2 - 1) * Math.max(1.05, 1.1 * wide) * far
      if (Math.abs(side) < s.wood[2]) side += s.wood[2] * Math.sign(side || 1) * 1.4
      out.set([s.eye[0] + ax * far - az * side, s.eye[2] + az * far + ax * side, .17 + .2 * r(), 25 + 11 * r(), .05 * (r() - .5), .05 * (r() - .5), own, 0], o)
    }
  }
  return out
}
export type { P3 }
