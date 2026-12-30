// ОПОЗДАВШИЕ ЗЕРКАЛА · where the mirrors stand in the black water, how late he is in each of them, and where the lens is. Metres, he is 1.72 tall.
import { hash } from './shatter'
export { tall } from '../strain/shots'

export type P3 = readonly [number, number, number]
export type Setup = 'hero' | 'near' | 'shore' | 'press' | 'mend' | 'burst' | 'hall' | 'wheel' | 'giant' | 'below'
export const MOST = 14
export interface Mirror {
  /** The middle of its foot. */
  x: number; z: number; y?: number
  w: number; h: number
  /** The way it faces (0: at the lens), how far it leans back, how far it tilts to the right. */
  turn: number; lean?: number; roll?: number
  /** Seconds he is behind; `spread`: how much of that belongs to the single piece; his size in it. */
  late: number; spread?: number; size?: number
  /** The streak of light on the wet glass: where (0..1), how wide, how strong. `back`: the mist behind him, `shaft`: the beam that it shows. */
  glare: P3; back: number; shaft?: number
  red?: true; empty?: true; crack?: number
}
export interface Place {
  mirrors: readonly Mirror[]
  him?: P3 // x, z, size
  /** He lies in the water below us: x, z, size. */
  well?: P3
  /** The mirrors that a blow moves, one group for every phrase. */
  groups: readonly (readonly number[])[]
  only?: true // the water alone: what hangs in it is not there
  beam: number; halo: number
}
/** A mirror between two points of the water, both given by x and the distance from the lens of the first shot. */
const slab = (xa: number, da: number, xb: number, db: number, h: number, more: Omit<Mirror, 'x' | 'z' | 'w' | 'h' | 'turn'>): Mirror => ({ x: (xa + xb) / 2, z: 3.58 - (da + db) / 2, w: Math.hypot(xb - xa, db - da), h, turn: Math.atan2(db - da, xb - xa), ...more })

// The approved picture, measured: the lens stands 1.04 m above the water, 3.58 m from him.
const HERO: readonly Mirror[] = [
  slab(-2.82, 4.94, -2.35, 5.75, 3.6, { late: .25, size: .95, glare: [.02, .5, 1.3], back: 1.1, shaft: 1.2 }),
  slab(-2.67, 6.69, -1.74, 7.35, 3.2, { late: .55, glare: [.95, .5, .8], back: 1.2, shaft: 1, crack: .16 }),
  slab(-2.24, 10.2, -1.5, 11.1, 4.35, { late: 1.8, size: 1.2, glare: [.1, .3, .18], back: .35 }),
  slab(-1.6, 11.6, -.95, 12.4, 4.25, { late: 1.65, size: 1.2, glare: [.95, .2, .2], back: .3 }),
  slab(-1.12, 13.2, -.23, 13.9, 3.75, { late: .85, size: 1.35, glare: [.95, .3, .3], back: .7 }),
  slab(.32, 27, 1.26, 27.6, 5, { late: 1.5, size: 2, glare: [.1, .3, .3], back: .8 }),
  slab(.51, 10.75, 1.8, 11.8, 4, { late: 1.15, size: 1.25, glare: [.95, .5, 1], back: .9, red: true }),
  slab(2.31, 14.3, 3.73, 15.5, 3.64, { late: 1.4, size: 1.3, glare: [.9, .3, .25], back: .6 }),
  slab(4.5, 18.8, 5.6, 19.5, 3.57, { late: 1.75, size: 1.2, glare: [.1, .3, .25], back: .6 }),
  slab(1.87, 6.2, 2.75, 5.19, 3.35, { late: .4, glare: [.0, .42, 2.2], back: .8, shaft: 1.1, roll: .075, empty: true }),
]
const two = (n: number, make: (k: number, side: number) => Mirror) => Array.from({ length: 2 * n }, (_, i) => make(i >> 1, i % 2 ? 1 : -1))
const HALL: readonly Mirror[] = [
  ...two(6, (k, side) => ({ x: side * (1.5 + .05 * k), z: .15 - 1.75 * k - .13 * k * k, w: 1.5, h: 3.5, turn: -side * (.92 - .04 * k), late: .1 + .3 * k + (side > 0 ? .15 : 0), size: 1.05, glare: [side > 0 ? .95 : .05, .35, .8 - .08 * k], back: 1.3, shaft: k ? 0 : .5 })),
  { x: 0, z: -14.4, w: 2.4, h: 4.6, turn: 0, late: 1.95, size: 1.6, glare: [.5, .6, .5], back: 1.6, red: true },
]
const WHEEL: readonly Mirror[] = Array.from({ length: 10 }, (_, i) => {
  const a = i / 10 * 2 * Math.PI
  return { x: 1.5 * Math.sin(a), z: 1.5 * Math.cos(a), w: .98, h: 2.7, turn: a + Math.PI, lean: 1.12, late: .06 + .19 * i, size: 1.25, glare: [.5, .7, .9] as P3, back: 2, ...(i === 3 ? { red: true as const } : {}) }
})
const GIANT: readonly Mirror[] = [
  { x: .2, z: -2.6, y: -.1, w: 7.2, h: 4.6, turn: .06, late: 0, spread: 1.95, size: 2.2, glare: [.12, .35, 1.2], back: 2, shaft: .9, crack: .3 },
  { x: 3.4, z: -.2, w: 1.2, h: 3.6, turn: -.75, late: .9, glare: [.1, .3, .7], back: 1, red: true },
]
const BELOW: readonly Mirror[] = Array.from({ length: 7 }, (_, i) => {
  const k = i - 3
  return { x: 1.5 * k, z: -1.5 - .22 * k * k + .5 * hash(i), w: 1.3, h: 3.5 + .7 * hash(i + 4), turn: -.14 * k, late: .15 + .27 * Math.abs(k) + (k > 0 ? .13 : 0), size: 1.8, glare: [k > 0 ? .05 : .95, .3, .9] as P3, back: 1.9, ...(i === 4 ? { red: true as const } : {}) }
})
const home = { mirrors: HERO, him: [-.53, 0, 1] as P3, groups: [[1, 6], [0, 9], [4, 7], [6, 9]], beam: 1, halo: .2 }
const PLACES: Record<Setup, Place> = {
  hero: home, near: home, shore: home, press: home, mend: home,
  burst: { ...home, him: [0, .2, 1.04], beam: .7, halo: 1 },
  hall: { mirrors: HALL, him: [-.5, .2, 1], groups: [HALL.map((_, i) => i)], beam: .25, halo: .5 },
  wheel: { mirrors: WHEEL, well: [0, .1, 1.5], groups: [WHEEL.map((_, i) => i)], beam: .15, halo: 0 },
  giant: { mirrors: GIANT, him: [-1.5, 1.35, 1], groups: [[0], [0, 1]], beam: 0, halo: .15 },
  below: { mirrors: BELOW, him: [0, .7, 1.1], groups: [[0, 3, 6], [1, 5], [2, 4]], only: true, beam: 0, halo: .2 },
}
export const place = (setup: Setup) => PLACES[setup]

export interface Shot { eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number }
export function shoot(setup: Setup, u: number, orbit: number, strain = 0): Shot {
  const make = (eye: P3, at: P3, fov: number, focus: number, blur: number, roll = 0, swing = .03): Shot => {
    const a = swing * orbit, c = Math.cos(a), k = Math.sin(a), x = eye[0] - at[0], z = eye[2] - at[2]
    return { roll, focus, blur, eye: [at[0] + c * x + k * z, eye[1], at[2] + c * z - k * x], at, fov }
  }
  const s = strain
  switch (setup) {
    case 'hero': return make([.02 + .1 * u, 1.04, 3.66 - .22 * u], [.02 + .06 * u, 1.05, -2], 36, 3.6, 1.6)
    case 'mend': return make([.3 - .28 * u, 1.3 - .26 * u, 5 - 1.34 * u], [.02, 1.2 - .15 * u, -2], 36, 5 - 1.4 * u, 4 - 2.4 * u)
    case 'near': return make([-.24 + .14 * u, 1.46, 1.95 - .12 * u], [.62, 1.4, -6], 40, 1.95, 4, .02, .015)
    case 'shore': return make([.75 - .2 * u, .3, 3.3 - .2 * u], [.6, 1.22, -6], 42, 5, 3, -.025, .02)
    case 'press': return make([.02 + .05 * s, 1.04 + .16 * s, 3.66 - 1.45 * s], [.02 - .25 * s, 1.05 + .36 * s, -2 - 3 * s], 36, 3.6 - 1.3 * s, 5 + 3 * s, .03 * s)
    case 'burst': return make([.1 - .2 * u, 1.18, 4.3 - .35 * u], [0, 1.42, 0], 44, 4, 6, .04 - .08 * u)
    case 'hall': return make([.42 - .3 * u, 1.12, 3.9 - .6 * u], [.12, 1.42, -6], 46, 4.2, 5, -.02)
    case 'wheel': return make([.2, 7.2 - .8 * u, 1.5], [0, 0, .1], 46, 7, 2, .1 + .25 * u, 0)
    case 'giant': return make([.35 - .4 * u, 1.55, 4.7 - .4 * u], [.1, 1.95, -2.6], 44, 7.1, 9, .02)
    case 'below': return make([.3 - .5 * u, 1.75, 4.2 - .3 * u], [0, -1.2, -.6], 36, 6.2, .8, -.06 + .1 * u)
  }
}
