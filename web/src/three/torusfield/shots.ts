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
const base = { roll: 0, focus: 1.35, blur: 2.6, move: [.5, .12, .03] as const, size: 1, throat: 0, tall: 1, lean: .17, pinch: 1, near: 0, jet: 1, dark: .95 }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, eye: [.03, .86, 2.06], at: [.03, -.13, 0], fov: 43, near: 1 },
  rim: { ...base, eye: [-.95, .62, 1.12], at: [.12, .2, -.1], fov: 50, focus: .8, blur: 4, near: .3, roll: .08 },
  mouth: { ...base, eye: [.3, 1.75, .95], at: [0, .05, 0], fov: 46, focus: 1.6, blur: 3, lean: .08, jet: .6 },
  flank: { ...base, eye: [1.35, .18, 1.35], at: [-.05, .02, 0], fov: 44, focus: 1.1, blur: 5, near: .5, roll: -.12 },
  last: { ...base, eye: [0, .56, 1.72], at: [0, .02, 0], fov: 40, focus: 1.4, blur: 2, near: .5, move: [.6, .25, 0], lean: .1, pinch: 0 },
  home: { ...base, eye: [0, 1.05, 2.7], at: [0, .02, 0], fov: 43, focus: 1.9, move: [.4, .7, -.18] },
  fall: { ...base, eye: [.07, 1.95, .25], at: [0, -1.4, 0], up: [0, 0, -1], fov: 78, focus: .9, blur: 2.4, throat: .26, size: 1.5, move: [0, 0, 0], pinch: 0, jet: .3, dark: 0 },
  burst: { ...base, eye: [.2, -.3, 2.7], at: [0, .05, 0], fov: 64, focus: 1.3, blur: 3.4, size: 2.1, jet: 1.5, tall: 1.25, move: [.5, .5, .4] },
  wide: { ...base, eye: [0, .9, 3.7], at: [0, .05, 0], fov: 52, focus: 2.8, blur: 3, size: 1.5, jet: 1.8, tall: 1.2, pinch: .4 },
  skim: { ...base, eye: [-1.32, .9, 1.66], at: [.7, .16, -.2], fov: 72, focus: 1.1, blur: 4.5, size: 1.9, roll: .2, move: [.9, .5, 0], jet: 1.3 },
  down: { ...base, eye: [.12, 3.1, .5], at: [0, 0, 0], up: [0, 0, -1], fov: 56, focus: 2.6, blur: 5, size: 1.6, throat: .16, lean: .04, pinch: 0, move: [.6, .9, 0], jet: .25, dark: .5 },
  up: { ...base, eye: [.09, -.86, .12], at: [-.05, 2, -.1], up: [0, 0, 1], fov: 98, focus: .8, blur: 2.6, size: 1.7, throat: .3, lean: .05, pinch: 0, move: [.6, .1, .26], jet: .22, dark: 0 },
  giant: { ...base, eye: [.15, .8, 2.05], at: [-.1, .1, 0], fov: 60, focus: 1, blur: 5, size: 1.75, jet: 1.4, near: .8, roll: -.07 },
}
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), s.at[1] + q * d[1] + rise * u, s.at[2] + q * (c * d[2] - k * d[0])] }
}
