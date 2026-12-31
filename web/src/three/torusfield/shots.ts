// ТОР · the set-ups. The field is about one unit in radius, its axis stands on y; violet on the left, cyan on the right.
export type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'rim' | 'mouth' | 'flank' | 'last' | 'home' | 'fall' | 'burst' | 'wide' | 'skim' | 'down' | 'up' | 'giant'

export interface Shot {
  eye: P3; at: P3; up?: P3; fov: number; roll: number
  focus: number; blur: number // distance; pixels at 1080 lines
  /** Over the shot: radians round the subject per radian of travel, how far the lens goes in, and up. */
  move: readonly [swing: number, dolly: number, rise: number]
  size: number; throat: number; tall: number; lean: number; pinch: number
  near: number // the soft beads right at the lens
  jet: number
  dark: number // how black the mouth is
}
const base = { roll: 0, focus: 1.35, blur: 2.6, move: [.9, .3, .06] as const, size: 1, throat: 0, tall: 1, lean: .17, pinch: 1, near: 0, jet: 1, dark: .95 }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, eye: [.03, .86, 2.06], at: [.03, -.13, 0], fov: 43, near: 1, move: [.8, .08, .03] },
  rim: { ...base, eye: [-.95, .62, 1.12], at: [.12, .2, -.1], fov: 50, focus: .8, blur: 4, near: .3, roll: .08 },
  mouth: { ...base, eye: [.3, 1.75, .95], at: [0, .05, 0], fov: 46, focus: 1.6, blur: 3, lean: .08, jet: .6 },
  flank: { ...base, eye: [1.35, .18, 1.35], at: [-.05, .02, 0], fov: 44, focus: 1.1, blur: 5, near: .5, roll: -.12 },
  last: { ...base, eye: [0, .56, 1.72], at: [0, .02, 0], fov: 40, focus: 1.4, blur: 2, near: .5, move: [.6, .25, 0], lean: .1, pinch: 0 },
  home: { ...base, eye: [0, 1.05, 2.7], at: [0, .02, 0], fov: 43, focus: 1.9, move: [.4, .7, -.18] },
  fall: { ...base, eye: [.07, 1.95, .25], at: [0, -1.4, 0], fov: 78, focus: .9, blur: 2.4, throat: .3, size: 1.9, move: [0, 0, 0], pinch: 0, jet: .5, dark: 0 },
  burst: { ...base, eye: [.2, -.3, 2.7], at: [0, .05, 0], fov: 64, focus: 1.3, blur: 3.4, size: 2.1, jet: 1.5, tall: 1.25, move: [.5, .5, .4] },
  wide: { ...base, eye: [0, .9, 3.7], at: [0, .05, 0], fov: 52, focus: 2.8, blur: 3, size: 1.5, jet: 1.8, tall: 1.2, pinch: .4 },
  skim: { ...base, eye: [-1.32, .9, 1.66], at: [.7, .16, -.2], fov: 72, focus: 1.1, blur: 4.5, size: 1.9, roll: .2, move: [2.4, .4, 0], jet: 1.3, dark: .6 },
  down: { ...base, eye: [.55, 2.3, .85], at: [.05, 0, 0], up: [0, 0, -1], fov: 58, focus: 2, blur: 4, size: 1.6, throat: .24, lean: .04, pinch: 0, move: [1.6, .8, 0], jet: .3, dark: .2, roll: .2 },
  up: { ...base, eye: [.09, -.86, .12], at: [-.05, 2, -.1], up: [0, 0, 1], fov: 98, focus: .8, blur: 2.6, size: 1.7, throat: .3, lean: .05, pinch: 0, move: [.6, .1, .26], jet: .22, dark: 0 },
  giant: { ...base, eye: [.15, 1.12, 2.15], at: [-.1, -.02, 0], fov: 60, focus: 1.2, blur: 4, size: 1.75, jet: 1.4, near: .8, roll: -.07 },
}
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), s.at[1] + q * d[1] + rise * u, s.at[2] + q * (c * d[2] - k * d[0])] }
}

/** The drop, one flight without a cut: the ring in front of the lens bursts, its rim sweeps by below, then the mouth and the throat. */
const FLIGHT: readonly (readonly number[])[] = [ // when · eye · where to · angle · roll
  [0, 0, .56, 1.72, 0, .02, 0, 40, 0],
  [.12, 0, 1.16, 1.72, 0, .05, -.1, 74, -.12],
  [.33, .12, 1.24, .94, 0, -.4, -.25, 82, .2],
  [.66, .08, .52, .34, 0, -1.2, -.12, 86, .5],
  [1, .04, -.06, .16, 0, -2, -.1, 90, .85],
]
export function flight(q: number): Pick<Shot, 'eye' | 'at' | 'fov' | 'roll'> {
  const n = FLIGHT.length - 1
  let i = 0
  while (i < n - 1 && FLIGHT[i + 1][0] <= q) i++
  const slope = (j: number, k: number) => { const [a, b] = [FLIGHT[Math.max(0, j - 1)], FLIGHT[Math.min(n, j + 1)]]; return (b[k] - a[k]) / (b[0] - a[0]) }
  const [a, b] = [FLIGHT[i], FLIGHT[i + 1]], long = b[0] - a[0], f = (q - a[0]) / long
  const [ex, ey, ez, ax, ay, az, fov, roll] = [1, 2, 3, 4, 5, 6, 7, 8].map(k => (1 + 2 * f) * (1 - f) ** 2 * a[k] + f * (1 - f) ** 2 * long * slope(i, k) + f * f * (3 - 2 * f) * b[k] + f * f * (f - 1) * long * slope(i + 1, k))
  return { eye: [ex, ey, ez], at: [ax, ay, az], fov, roll }
}
