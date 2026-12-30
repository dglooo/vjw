// СТЕКЛО · the bodies as data: what they are made of, where they crack, and the table of pieces the tracer reads. Pure logic, no GL.
import { hash, quat, turn, type P3, type Quat } from '../strain/rig'
export { hash, quat, turn, type P3, type Quat }
export const MOST = 36, CUTS = 10
type Plane = readonly [number, number, number, number]
export interface Body {
  form: readonly [kind: 0 | 1 | 2 | 3, r: number, bend: number, half: number] // planes only, ball, drum along y, lens along z
  own?: readonly Plane[]
  at: P3
  turn?: P3 // yaw, pitch, spin
  mark?: readonly [number, number, number, number] // the worked place and how wide it is; the cracks run from here
  work?: readonly [cone: number, rings: number, waves: number]
  cracks?: readonly P3[] // seeds of the pieces
  hair?: boolean // its cracks stay hairlines
  swirl?: readonly [rings: number, pull: number, from: number] // the drawing runs into the worked place from one side; one body of a place
  still?: boolean // a plinth: no blow moves it
  unseen?: boolean // out of the picture, only its light on the floor is there; these stand last in a place
  crawl?: number // it turns slowly about its own axis, and its light with it, 1/s
  loose?: P3 // a splinter: it came out of here
  from?: P3 // where it stands before a build brings it into line
  lunge?: number // how much its pieces fly at the lens
  swing?: P3 // how a blow turns it: yaw, pitch, spin
  print?: readonly [rings: number, dense: number, arms: number, funnel: number] // the drawing it carries, whole or in pieces
  size?: P3 // half its size, for the cutting; measured if not given
}
export interface Piece { body: number; pivot: P3; r: number; own: number; cuts: readonly Plane[] }

const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function holds({ form: [kind, r, bend, half], own = [] }: Body, p: P3) {
  const [x, y, z] = p
  return own.every(c => dot(c, p) <= c[3] + 1e-6) && (kind === 0 || (kind === 1 ? Math.hypot(x, y, z) : kind === 2 ? Math.hypot(x, z) : Math.hypot(x, y)) <= r)
    && (kind !== 3 || (Math.hypot(x, y, z + bend - half) <= bend && Math.hypot(x, y, z - bend + half) <= bend))
}
/** Every seed keeps what is nearer to it than to any other seed. A piece keeps only the planes that touch it: found on a grid of points. */
export function pieces(bodies: readonly Body[], whole = false): Piece[] {
  const N = 21
  return bodies.flatMap((b, body): Piece[] => {
    const own = b.own ?? [], seeds: readonly P3[] = (!whole && b.cracks) || [[0, 0, 0]], [kind, r] = b.form, tall = Math.max(0, ...own.map(c => c[3]))
    const size: P3 = b.size ?? (kind === 0 ? [tall * 2.4, tall * 2.4, tall * 2.4] : kind === 2 ? [r, tall, r] : kind === 3 ? [r, r, b.form[3]] : [r, r, r])
    const found = seeds.map(() => [] as P3[]), step = Math.max(...size) * 2 / (N - 1)
    for (let i = 0; i < N ** 3; i++) {
      const at = [i % N, Math.floor(i / N) % N, Math.floor(i / N / N)], p: P3 = [(at[0] / (N - 1) * 2 - 1) * size[0], (at[1] / (N - 1) * 2 - 1) * size[1], (at[2] / (N - 1) * 2 - 1) * size[2]]
      if (!holds(b, p)) continue
      let near = 0, best = Infinity
      seeds.forEach((s, k) => { const d = (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 + (p[2] - s[2]) ** 2; if (d < best) [near, best] = [k, d] })
      found[near].push(p)
    }
    if (seeds.length === 1) return [{ body, pivot: [0, 0, 0], r: found[0].reduce((m, p) => Math.max(m, Math.hypot(...p)), 0) + step, own: own.length, cuts: own }]
    return seeds.flatMap((s, k): Piece[] => {
      const at = found[k], mean = (j: number) => at.reduce((n, p) => n + p[j], 0) / at.length, pivot: P3 = [mean(0), mean(1), mean(2)]
      if (!at.length) return []
      const touches = (c: Plane) => at.reduce((m, p) => Math.min(m, c[3] - dot(c, p)), Infinity)
      const mine = own.filter(c => touches(c) < step * 1.6), cuts = seeds.flatMap((o, j): Plane[] => {
        if (j === k) return []
        const n = [o[0] - s[0], o[1] - s[1], o[2] - s[2]], l = Math.hypot(...n)
        return [[n[0] / l, n[1] / l, n[2] / l, (dot(o, o) - dot(s, s)) / 2 / l]]
      }).map(c => [touches(c), c] as const).sort((x, y) => x[0] - y[0]).map(([, c]) => c)
      return [{ body, pivot, r: at.reduce((m, p) => Math.max(m, Math.hypot(p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2])), 0) + step * 1.2, own: mine.length, cuts: [...mine, ...cuts].slice(0, CUTS) }]
    })
  })
}
/** A roof of four faces: half its width, half its depth, how high, where the foot is. */
export function pyramid(wide: number, deep: number, high: number, foot: number): Plane[] {
  const lean = (side: number) => { const l = Math.hypot(side, high); return [high / l, side / l, (high + foot) * side / l] }
  const [a, b, d] = lean(wide), [e, f, g] = lean(deep)
  return [[a, b, 0, d], [-a, b, 0, d], [0, f, e, g], [0, f, -e, g], [0, -1, 0, -foot]]
}
export const block = (x: number, y: number, z: number): Plane[] => [[1, 0, 0, x], [-1, 0, 0, x], [0, 1, 0, y], [0, -1, 0, y], [0, 0, 1, z], [0, 0, -1, z]]
export const caps = (y: number): Plane[] => [[0, 1, 0, y], [0, -1, 0, y]]
export function times([a, b, c, d]: Quat, [x, y, z, w]: Quat): Quat {
  return [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z]
}
export function about([x, y, z]: P3, angle: number): Quat {
  const l = Math.hypot(x, y, z) || 1, s = Math.sin(angle / 2) / l
  return [x * s, y * s, z * s, Math.cos(angle / 2)]
}
/** The piece that a point of the room lies in, or -1. */
export function within(at: P3, row: readonly Piece[], bodies: readonly Body[], ball: Float32Array, spin: Float32Array) {
  return row.findIndex((q, i) => {
    const [x, y, z, w] = spin.subarray(4 * i), l = turn([-x, -y, -z, w], [at[0] - ball[4 * i], at[1] - ball[4 * i + 1], at[2] - ball[4 * i + 2]])
    const p: P3 = [l[0] + q.pivot[0], l[1] + q.pivot[1], l[2] + q.pivot[2]]
    return ball[4 * i + 3] > 0 && holds(bodies[q.body], p) && q.cuts.every(c => dot(c, p) <= c[3])
  })
}
