// ПОДО ЛЬДОМ · which slabs stand where, and how tons of ice get up and fall. Pure logic, no GL.
import type { P2 } from './plate'
export type P3 = readonly [number, number, number]
const hash = (x: number) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s) }
const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10) }

/** Outlines of the front faces, metres from the middle of the foot. The first four are read off the approved picture. */
export const FORMS: readonly { line: readonly P2[]; thick: number }[] = [
  { thick: 1.15, line: [[-2.2, -1.5], [-2.25, .2], [-2.75, 1.75], [-3.3, 3.1], [-3.5, 3.6], [-3.85, 5.2], [-3.9, 6.5], [-2.9, 7.3], [-1.9, 6.5], [-1.25, 5.3], [-.6, 4.75], [.4, 3.95], [1.3, 3.1], [2.2, 2.05], [2.85, 1.25], [3.05, .35], [3, -1.5]] },
  { thick: .55, line: [[.5, -1], [.95, 1.9], [1.25, 3.4], [.85, 3.3], [0, 2.5], [-.95, 1.6], [-.55, .2], [-.6, -1]] },
  { thick: .5, line: [[-1.4, -.8], [-1.2, .4], [-.6, 1.5], [.4, 1], [1.9, .05], [2.2, -.8]] },
  { thick: .7, line: [[-3.2, -.9], [-3, .9], [-1.2, 1.2], [1.4, 1.6], [1.95, .6], [1.7, -.9]] },
  { thick: .42, line: [[-.9, -.6], [-.8, .35], [.15, .8], [.85, .2], [.8, -.6]] },
  { thick: .3, line: [[-.6, -.5], [-.35, .75], [.5, .3], [.75, -.5]] },
  { thick: .55, line: [[-.55, -.5], [-.6, .3], [-.05, .55], [.6, .35], [.5, -.5]] },
]
export const RUBBLE = 4 // from here on small pieces
/** Where the foot is, how it is turned and leans once it stands, how large. `wait`: beats after the cut. `fall`: beat at which it goes over, towards the lens (1) or away (-1). */
export interface Slab { form: number; x: number; z: number; yaw: number; lean?: number; roll?: number; size?: number; wait?: number; fall?: readonly [beat: number, way: 1 | -1] }

/** Pieces thrown up around the feet. */
export function scatter(seed: number, feet: readonly Slab[], count: number): Slab[] {
  return Array.from({ length: count }, (_, i) => {
    const h = (k: number) => hash(seed * 9.1 + i * 3.7 + k * 1.3), foot = feet[i % feet.length], wide = (foot.form ? 1.7 : 3) * (foot.size ?? 1), a = 6.283 * h(1), far = wide * (.55 + .75 * h(2))
    return { form: RUBBLE + i % 3, x: foot.x + far * Math.cos(a), z: foot.z + .5 * far * Math.sin(a) + .7, yaw: 6.283 * h(3), lean: 1.5 * (h(4) - .5), roll: 1.2 * (h(5) - .5), size: .3 + 1.2 * h(6) ** 2, wait: .3 * h(7) }
  })
}
/** 0 lying … 1 standing. It starts slowly, goes too far and settles. `a` in seconds of matter. */
export const rise = (a: number) => a <= 0 ? 0 : a < .9 ? 1.07 * smooth(a / .9) : 1 + .07 * Math.exp(-3 * (a - .9)) * Math.cos(6 * (a - .9))
/** Radians out of the upright: nothing for a long moment, then everything at once. Lies flat after about a second. */
export const topple = (a: number) => a <= 0 ? 0 : Math.min(1.5, .035 * (Math.cosh(4.1 * a) - 1))
export const LANDS = Math.acosh(1.5 / .035 + 1) / 4.1

/** Foot and turn of a slab as [x, y, z, size, quaternion]. `up` from rise(), `over` from topple(), `sunk` metres under the water. */
export function pose(s: Slab, up: number, over: number, sunk: number, jolt: number) {
  const tilt = -Math.PI / 2 * (1 - up) + (s.lean ?? 0) * up + over * (s.fall?.[1] ?? 1) + jolt, size = s.size ?? 1, small = s.form >= RUBBLE
  const half = (small ? s.lean ?? 0 : tilt) / 2, [sy, cy, sx, cx, sz, cz] = [Math.sin(s.yaw / 2), Math.cos(s.yaw / 2), Math.sin(half), Math.cos(half), Math.sin((s.roll ?? 0) / 2), Math.cos((s.roll ?? 0) / 2)]
  // yaw · tilt about the foot · roll in its own plane
  const ax = cy * sx, ay = sy * cx, az = -sy * sx, aw = cy * cx
  return [s.x, (small ? (up - 1) * 1.2 * size - .12 * size : -.35 * (1 - up)) - sunk, s.z, size, ax * cz + ay * sz, ay * cz - ax * sz, az * cz + aw * sz, aw * cz - az * sz]
}
