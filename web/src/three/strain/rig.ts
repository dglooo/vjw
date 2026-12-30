// НАТЯЖЕНИЕ · forged rings and what is strung between them: poses, bundles, one row of numbers for every thread. Pure logic, no GL.
export type P3 = readonly [number, number, number]
export type Quat = readonly [number, number, number, number]
/** A ring; without a radius it is only a point where a cord is tied. `far`: never drawn, it stands out of the picture. */
export interface Ring { at: P3; r: number; yaw?: number; pitch?: number; spin?: number; far?: boolean }
/** Threads from ring a to ring b. `twist` turns their far ends, `dir` -1 runs against them: a flat woven sheet. */
export interface Bundle {
  a: number; b: number; n: number; twist?: number; dir?: 1 | -1; from?: number; span?: number
  thick?: number // m
  tight?: number // how much longer it is pulled than it wants to be
  heat?: readonly [angle: number, wide: number, place: number, long: number] // where it glows when the load is too much
  cut?: readonly [place: number, wide: number] // where it tears (one tuft in eight near a ring, its long end flies); else all near one ring or the other
  middle?: boolean // the middle threads go first
}
/** A thick cord of many fibres near the lens: one row, drawn as a bunch. */
export interface Cord { a: P3; b: P3; thick: number; hurt: number; wide?: number; heat?: number; snaps?: number; whip?: P3 } // `snaps`: the blow after the drop that breaks it, 0 = the drop; `whip`: where it flies then, m/s

export const NODES = 40, ROWS = 3072, HOOKS = 24, BUNDLES = 12, CORDS = 6
export const hash = (x: number) => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s) }

export function quat(yaw = 0, pitch = 0, spin = 0): Quat {
  const [cy, sy, cp, sp, cs, ss] = [yaw, pitch, spin].flatMap(a => [Math.cos(a / 2), Math.sin(a / 2)])
  // about y, then x, then its own axis
  const x = cy * sp, y = sy * cp, z = -sy * sp, w = cy * cp
  return [x * cs + y * ss, y * cs - x * ss, z * cs + w * ss, w * cs - z * ss]
}
export function turn([x, y, z, w]: Quat, [a, b, c]: P3): P3 {
  const i = y * c - z * b + w * a, j = z * a - x * c + w * b, k = x * b - y * a + w * c
  return [a + 2 * (y * k - z * j), b + 2 * (z * i - x * k), c + 2 * (x * j - y * i)]
}
/** Where a thread is tied on a ring: at the rim on one side of the band, or in the middle of it. */
export function hook(at: P3, r: number, q: Quat, angle: number, side = 0): P3 {
  const [x, y, z] = turn(q, [r * Math.cos(angle), r * Math.sin(angle), side * .165 * Math.min(1.4, Math.max(.42, r / 2.2))])
  return [at[0] + x, at[1] + y, at[2] + z]
}

/** Three texels for every thread: where it is tied; its length, where and when it tears; what it looks like. */
export function strings(rings: readonly Ring[], bundles: readonly Bundle[], cords: readonly Cord[], share = 1) {
  const rows = new Float32Array(ROWS * 12), poses = rings.map(r => quat(r.yaw, r.pitch, r.spin))
  let count = 0
  /** The rim that looks to the other ring: so the band never stands in front of its own threads. */
  const rim = (a: number, b: number) => {
    const n = turn(poses[a], [0, 0, 1]), p = rings[a].at, q = rings[b].at
    return Math.sign(n[0] * (q[0] - p[0]) + n[1] * (q[1] - p[1]) + n[2] * (q[2] - p[2]))
  }
  bundles.forEach((b, k) => {
    const sides = [rim(b.a, b.b), rim(b.b, b.a)]
    const n = Math.max(1, Math.round(b.n * share)), from = b.from ?? 0, span = b.span ?? 2 * Math.PI
    for (let i = 0; i < n && count < ROWS; i++, count++) {
      const h = (x: number) => hash(count * 1.37 + x * 7.7 + k * 31), tuft = Math.floor(i / 11), g = (x: number) => hash(tuft * 3.17 + x * 5.3 + k * 17), t = from + span * (i + .8 * (h(1) - .5)) / n
      const to = (b.dir ?? 1) * t + (b.twist ?? 0) + .012 * (h(2) - .5)
      const p = hook(rings[b.a].at, rings[b.a].r, poses[b.a], t, sides[0]), q = hook(rings[b.b].at, rings[b.b].r, poses[b.b], to, sides[1])
      const long = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
      const [angle, wide, place] = b.heat ?? [0, 1, .5], off = Math.abs(Math.atan2(Math.sin(t - angle), Math.cos(t - angle))) / wide
      const [at, broad] = b.cut ?? [place, 0]
      // They go in groups: neighbours nearly together, and never all of one side first.
      const group = .5 + .5 * Math.sin(3.1 * t + k * 2.3) * Math.cos(1.7 * t + k), order = Math.min(.995, Math.max(.005, b.middle ? 1.7 * Math.abs((i + .5) / n - .5) + .1 * h(3) : .3 * group + .64 * g(3) + .06 * h(3)))
      rows.set([
        b.a + .5 + .25 * sides[0], t, b.b + .5 + .25 * sides[1], to,
        long / (1 + (b.tight ?? .07) * (.85 + .3 * h(4))), Math.min(.93, Math.max(.07, (b.cut ? g(7) < .13 ? g(8) < .5 ? .12 : .88 : at + broad * (g(5) + g(6) - 1) : (g(6) < .5 ? .14 : .7) + .17 * g(5)) + .04 * (h(5) + h(6) - 1))), order, h(7),
        k, Math.min(1, off * .75 + .3 * h(8)), (b.thick ?? .0055) * (.7 + .7 * h(9) * h(9)), tuft,
      ], count * 12)
    }
  })
  const threads = count
  cords.slice(0, CORDS).forEach((c, i) => {
    const k = bundles.length + i, long = Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1], c.a[2] - c.b[2])
    rows.set([rings.length + 2 * i + .5, 0, rings.length + 2 * i + 1.5, 0, long / 1.03, c.hurt, .5, hash(i + 3), k, 1, c.thick, 0], count * 12)
    count++
  })
  return { rows, threads, count }
}
