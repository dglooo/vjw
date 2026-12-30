// НАТЯЖЕНИЕ · places in the dark: which rings hang there, what is strung between them, where the lens stands. Pure logic, no GL.
import type { Bundle, Cord, P3, Ring } from './rig'
export type Setup = 'burst' | 'hero' | 'axis' | 'cord' | 'nave' | 'net' | 'wait' | 'waist' | 'comb' | 'cage' | 'press' | 'heal'
export interface Place { rings: readonly Ring[]; bundles: readonly Bundle[]; cords: readonly Cord[]; close: number; pull: readonly number[]; far?: number; rope?: number; rip?: number } // `far`: how much of the dark lies between, 1 = as elsewhere; `rope`: the bundle on which a wave runs into the fire; `rip`: the share of a bundle that one blow tears, .2 if not given

/** The picture. The lens is at zero and looks along -z, the waist of the long bundle lies a little right of the middle. */
const great: readonly Ring[] = [
  { at: [-4.2, 2.3, -4.7], r: 2.9, yaw: -1.2, pitch: -.3, far: true }, // the long bundle comes from here
  { at: [4.95, .3, -6.3], r: 2.94, yaw: -.1, pitch: -.9 }, // and is tied here
  { at: [-1.75, 4.9, -8.1], r: 2, yaw: 0, pitch: -1.5, far: true }, // the second one falls from above
  { at: [-1.35, -4.1, -8], r: 2.7, yaw: 0, pitch: -1.45, far: true },
  { at: [-.36, 2.25, -9], r: 1.03, yaw: .5, pitch: -.35, far: true }, // a small one behind
  { at: [-3.95, .12, -10], r: .82, yaw: .8, pitch: .1 },
  { at: [5.54, .39, -8], r: 3.54, yaw: -.35, pitch: .85, spin: .8 }, // the one far right
  { at: [3.8, 5.8, -9], r: 1.7, yaw: .2, pitch: -1.3, far: true },
  { at: [.39, .9, -1.34], r: 1.4, yaw: .352, pitch: -.549, spin: .1 }, // we look through this one
  { at: [-3.7, 1.35, -4.4], r: .24, yaw: 1.3, far: true }, // the rope that carries the wave: from out of the picture
  { at: [1.35, .24, -5.1], r: .1, yaw: 1.3, far: true }, // into the place that burns
]
const strung: readonly Bundle[] = [
  { a: 4, b: 3, n: 260, twist: 1.6, tight: .06, thick: .0065 },
  { a: 5, b: 0, n: 130, twist: 2.2, tight: .06, thick: .0065 },
  { a: 7, b: 6, n: 150, twist: 2.2, tight: .06, thick: .004 },
  { a: 2, b: 3, n: 500, twist: 2.35, tight: .07, thick: .0034 },
  { a: 0, b: 1, n: 520, twist: 2.8, from: -3.37, span: 3.45, tight: .08, thick: .003, heat: [-2.9, .6, .64, .16] },
  { a: 9, b: 10, n: 120, twist: 1.2, tight: .1, thick: .0034, heat: [0, 99, .95, .17] },
]
const torn: readonly Cord[] = [
  { a: [-1.4, .1, -4.9], b: [4.9, .52, -5.4], thick: .035, hurt: .56, wide: .56, heat: 1 },
  { a: [1.75, -.08, -4.6], b: [-.5, -.62, -2], thick: .042, hurt: .62, wide: .16, heat: .12 },
  { a: [2.9, -.32, -3.3], b: [-.3, -1.02, -2.3], thick: .036, hurt: .6, wide: .15, snaps: 3, whip: [1, 7, 3] },
]
/** The room of the build. The drop breaks it where it stands. */
const rack: Omit<Place, 'pull'> = {
    rings: [{ at: [-2.7, .5, -5], r: 1.55, yaw: 1.12, pitch: .1 }, { at: [2.8, -.35, -5.2], r: 1.7, yaw: 1.02, pitch: -.12 }, { at: [-1.2, 4.6, -9.4], r: 1.9, pitch: 1.3 }, { at: [1, -4.4, -9.4], r: 2, pitch: 1.75 }],
    bundles: [
      { a: 2, b: 1, n: 170, twist: 2.1, tight: .06, thick: .0032, cut: [.5, .3] }, { a: 0, b: 3, n: 170, twist: 2.1, tight: .06, thick: .0032, cut: [.5, .3] },
      { a: 2, b: 3, n: 420, twist: 2.4, tight: .06, cut: [.5, .3] }, { a: 0, b: 1, n: 820, twist: 2, tight: .06, heat: [4.5, 1.7, .5, .15], cut: [.52, .16] },
    ],
    cords: [{ a: [-3.2, -1, -2.85], b: [3.6, -.46, -3.2], thick: .034, hurt: .493, wide: .194, heat: 1, snaps: 3, whip: [.6, 5, 4] }], close: -1,
}
const PLACES: Record<Setup, Place> = {
  press: { ...rack, pull: [3, 2] },
  burst: { ...rack, pull: [3, 2, 0, 1], rip: .95 },
  hero: { rings: great, bundles: strung, cords: torn, close: 8, pull: [4, 3, 2], rope: 5 },
  heal: { rings: great, bundles: strung, cords: torn, close: 8, pull: [4, 3, 2], rope: 5 },
  wait: { rings: great, bundles: strung, cords: torn.slice(0, 1), close: 8, pull: [4, 3, 2], rope: 5 },
  axis: {
    rings: [{ at: [0, 0, -2.7], r: 1.75, spin: .2 }, { at: [.5, -.3, -15], r: 2.6, yaw: .12, pitch: .1 }, { at: [3.4, 2, -9], r: 1.6, yaw: 1.2, far: true }, { at: [-6, -3, -10], r: 2.2, yaw: 1.3, far: true }],
    bundles: [{ a: 2, b: 3, n: 260, twist: 2.3, tight: .06 }, { a: 1, b: 0, n: 1000, twist: 2.35, tight: .08, thick: .0075, heat: [.4, .55, .5, .2] }],
    cords: [{ a: [-1.2, -1.24, -2.7], b: [.9, .4, -9], thick: .03, hurt: .3, wide: .2, heat: .8 }], close: -1, pull: [1],
  },
  cord: {
    rings: [{ at: [-5, 1.6, -6], r: 1.9, yaw: 1.2, pitch: .1 }, { at: [5.4, -.6, -6.4], r: 2.2, yaw: 1.1, pitch: -.2 }],
    bundles: [{ a: 0, b: 1, n: 520, twist: 2.4, tight: .07, heat: [1, .5, .5, .2] }],
    cords: [{ a: [-2.6, .5, -1.75], b: [2.7, -.42, -1.5], thick: .062, hurt: .52, wide: .26, heat: 1 }, { a: [-2.2, -1.5, -2.8], b: [2.6, .9, -3.3], thick: .04, hurt: .4, wide: .2, heat: .2 }], close: -1, pull: [0],
  },
  nave: {
    // Pillars of thread on both sides, their rings in the floor and in the vault, and one small ring held in the air between them.
    rings: [{ at: [.1, .35, -8.6], r: .62, yaw: .5, pitch: -.35 }, ...[[-2.9, -4.2], [3, -4.6], [-3.1, -8.4], [3.2, -9], [-3.2, -13.4], [3.3, -14]].flatMap(([x, z], i): Ring[] => [{ at: [x, 4.9, z], r: 1.75, pitch: 1.571, spin: i }, { at: [x, -2.9, z], r: 1.5, pitch: 1.571, spin: i }])],
    bundles: [
      { a: 9, b: 10, n: 260, twist: 2.3, tight: .06 }, { a: 11, b: 12, n: 260, twist: 2.3, tight: .06 }, { a: 5, b: 6, n: 380, twist: 2.35, tight: .07 }, { a: 7, b: 8, n: 380, twist: 2.35, tight: .07 },
      { a: 0, b: 3, n: 150, twist: 1.3, tight: .07 }, { a: 0, b: 7, n: 150, twist: 1.6, tight: .07, heat: [2, .9, .2, .16] }, { a: 0, b: 6, n: 130, twist: 1.2, tight: .07 }, { a: 1, b: 2, n: 520, twist: 2.4, tight: .07 }, { a: 3, b: 4, n: 520, twist: 2.4, tight: .07, heat: [.6, .4, .5, .1] },
    ],
    cords: [], close: -1, pull: [8, 7, 3, 2], far: .35, rip: .5,
  },
  net: {
    rings: [{ at: [.2, .1, -6.4], r: 2.75, yaw: .42, pitch: -.3, spin: .15 }, { at: [4.6, 2, -12], r: 1.6, yaw: .9 }, { at: [-5, -2.6, -11], r: 2, yaw: .8, pitch: .3 }],
    bundles: [{ a: 2, b: 1, n: 260, twist: 2.2 }, { a: 0, b: 0, n: 300, dir: -1, twist: Math.PI, from: -1.5, span: 3, tight: .06, cut: [.5, .16], middle: true }, { a: 0, b: 0, n: 300, dir: -1, from: .07, span: 3, tight: .06, cut: [.5, .16], middle: true, heat: [1.6, .5, .5, .12] }],
    cords: [], close: -1, pull: [1, 2],
  },
  waist: {
    rings: [{ at: [-3.4, .5, -4.2], r: 1.7, yaw: 1.25, pitch: .1 }, { at: [4.2, -.4, -5.4], r: 2, yaw: 1.1, pitch: -.1 }, { at: [-1, 4, -9], r: 1.8, pitch: 1.2 }, { at: [1.4, -4.4, -9], r: 2, pitch: 1.7, far: true }],
    bundles: [{ a: 2, b: 3, n: 300, twist: 2.5, tight: .06 }, { a: 0, b: 1, n: 760, twist: 2.7, tight: .08, thick: .0042, heat: [4.4, .4, .5, .1] }], cords: [], close: -1, pull: [1, 0],
  },
  comb: {
    rings: [{ at: [1.15, -.2, -2.9], r: 1.9, yaw: .95, pitch: .12, spin: .3 }, { at: [-6.6, 1.6, -9], r: 2.4, yaw: 1.1 }, { at: [6, 3, -11], r: 2, yaw: 1 }],
    bundles: [{ a: 2, b: 1, n: 260, twist: 2 }, { a: 0, b: 1, n: 620, twist: 2.2, tight: .08, thick: .0065, heat: [2.6, .35, .42, .1] }], cords: [], close: -1, pull: [1, 0], far: .4,
  },
  cage: {
    // Inside: the threads fall all around the lens, the ring they hang from is overhead.
    rings: [{ at: [.2, 3.1, -3.9], r: 2.5, yaw: .1, pitch: 1.38, spin: .3 }, { at: [-.1, -4.2, -3.6], r: 2.9, pitch: 1.62, far: true }, { at: [-5.4, 1.4, -10], r: 1.8, yaw: 1 }, { at: [6, 2.6, -10.5], r: 2.1, yaw: 1.2 }],
    bundles: [{ a: 2, b: 3, n: 420, twist: 2.4, tight: .06 }, { a: 0, b: 1, n: 760, twist: 1.75, tight: .07, thick: .006, heat: [4.4, .4, .4, .1] }], cords: [], close: -1, pull: [1, 0],
  },
}
export const place = (setup: Setup) => PLACES[setup]

const house = { roll: 0, focus: 4.6, blur: 4 } // blur: px of a 1080 picture at infinity
export type Shot = typeof house & { eye: P3; at: P3; fov: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** `limit`: where the build stood when it broke. */
export function shoot(setup: Setup, u: number, orbit: number, limit = 1): Shot {
  const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house> = {}, swing = .08): Shot => {
    const a = swing * orbit, c = Math.cos(a), k = Math.sin(a), x = eye[0] - at[0], z = eye[2] - at[2]
    return { ...house, ...more, eye: [at[0] + c * x + k * z, eye[1], at[2] + c * z - k * x], at, fov }
  }
  switch (setup) {
    case 'axis': return make([.12 - .16 * u, .1, .25 - 1.35 * u], [.2, -.1, -9], 58, { focus: 4.5, blur: 8, roll: -.05 * u }, .03)
    case 'cord': return make([-.25 + .5 * u, .1, .35], [.05 + .2 * u, .02, -1.65], 34, { focus: 1.95, blur: 14, roll: -.06 }, .14)
    case 'nave': return make([.9 - 1.1 * u, -1.75, 1.2 - 1.6 * u], [0, .55, -8.6], 58, { focus: 8, blur: 5, roll: .035 }, .1)
    case 'net': return make([-.6 + .8 * u, -.4, .4 - 1.1 * u], [.15, .1, -6.4], 40, { focus: 6.2, blur: 7, roll: .07 }, .14)
    case 'waist': return make([.1 - .4 * u, .25, -.15 - .5 * u], [.95, -.02, -4.9], 46, { focus: 4.8, blur: 11, roll: -.04 }, .12)
    case 'comb': return make([-.5 + .4 * u, .25, .5], [-.35, .1, -3.4], 44, { focus: 3, blur: 13, roll: .05 }, .14)
    case 'cage': return make([-.25 + .4 * u, -1.35, .35 - .3 * u], [.1, .95, -3.9], 56, { focus: 4.4, blur: 7, roll: .08 - .05 * u }, .16)
    case 'press': return make([.5 - .5 * u, .15 - .1 * u, mix(1.3, .1, Math.min(1.3, u))], [.05, mix(0, -.05, Math.min(1, u)), -5], 43, { focus: mix(6.2, 5, Math.min(1, u)), blur: 7, roll: .03 - .06 * u }, .1)
    // The blow throws the lens back from where the build left it, then it drifts to the ring that swings in front.
    case 'burst': {
      const s = shoot('press', limit, orbit), e = Math.min(1, Math.max(0, u - .12) / .6), k = e * e * (3 - 2 * e), to = (a: P3, b: P3): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
      return { ...s, eye: to([s.eye[0], s.eye[1], s.eye[2] + 1.1 * (1 - Math.exp(-20 * u))], [.35, .15, -1.75 - .45 * u]), at: to(s.at, [2.2, -.2, -5.2]), fov: mix(s.fov, 50, k), focus: mix(s.focus, 4, k), roll: s.roll + .1 * k }
    }
    default: return make([.1 * u, .02, -.35 * u], [0, 0, -6], 42, {}, .05)
  }
}
/** Degrees of the short side that keep the width of the shot on a narrow stage. */
export const tall = (fov: number, aspect: number) => aspect >= 1.5 ? fov : Math.min(100, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (1.5 / Math.max(aspect, .4)) ** .6) * 180 / Math.PI)
