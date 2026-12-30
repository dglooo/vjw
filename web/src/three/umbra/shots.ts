// ТЕНИ · the set-ups: where the lens is, which trees stand before it, who throws the shadows and where their lamp hangs.
// Metres. The water is y = 0 and the lens looks along −z; yaw 90 turns a face to the right.
import type { Key } from './poses'
import { ARM, COAT, HAIR, ROBE } from './people'
export { tall } from '../quicksilver/shots'

export type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'alone' | 'pond' | 'bough' | 'last' | 'home' | 'rise' | 'meet' | 'brow' | 'water' | 'palm' | 'gate'
export interface Person { at: P3; size: number; yaw: number; wear: number; keys: readonly Key[]; open?: number } // how far a robe stands open
export interface Group {
  at: readonly [x: number, z: number]
  lamp: P3 // metres aside from the line that runs from the lens through them, over the water, behind them (or before them: < 0)
  dark: number; reach: number; soft: number // how black their shadow is, after how many metres it gets thin, how fast its edge opens
  who: readonly Person[]
  pair?: boolean // their foreheads touch
  pane?: readonly [x: number, y: number, wide: number, high: number] // the only part of them that counts
}
export interface Shot {
  eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number
  /** Over the shot: radians round the subject per radian of travel, how far the lens goes in, and up. */
  move: readonly [swing: number, dolly: number, rise: number]
  seed: number
  trees: readonly (readonly [x: number, z: number, thick: number, high?: number, leanX?: number, leanZ?: number])[]
  wood: readonly [near: number, far: number, open: number] // the other trees; half of the gap that they leave for the light
  glow: readonly [side: number, height: number, narrow: number] // degrees from the axis of the lens, over the horizon
  air: readonly [thick: number, low: number, high: number, body: number] // of it over the water, and up to where; how black a body itself is
  red: number
  film: number // how much light lies on the water itself
  rays: number // how far a shadow reaches in the mist, for every metre of it on the water
  post: readonly [edge: number, lean: number] // the black trunk at the glass: how far it reaches into the picture
  groups: readonly Group[]
}
export const ray = (side: number, height: number): P3 => {
  const a = side * Math.PI / 180, e = height * Math.PI / 180
  return [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)]
}
const one = (keys: readonly Key[], size: number, yaw: number, wear = 0, x = 0, z = 0, y = 0): Person => ({ at: [x, y, z], size, yaw, wear, keys })
/** Two, forehead to forehead. Each has a lamp of his own, so that the shadows fall apart and the light comes through between them. */
const pair = (at: Group['at'], size: number, y: number, high: number, far: number, more: Pick<Group, 'dark' | 'reach' | 'soft'>): Group[] => [
  { at, lamp: [.009 * size * far, high, far], ...more, pair: true, who: [one(['lean', 'near', 'lean', 'rest'], size * 1.03, 90, COAT, 0, 0, y)] },
  { at, lamp: [-.009 * size * far, high, far], ...more, pair: true, who: [one(['meet', 'give', 'meet', 'lift'], size * .985, -90, COAT + HAIR, 0, 0, y)] },
]
const reach: readonly Key[] = ['up', 'higher', 'up', 'ask'], WALK: readonly Key[] = ['step', 'past', 'pace', 'pass'], PACE: readonly Key[] = ['pace', 'pass', 'step', 'past']
const base = { roll: 0, focus: 24, blur: 1.3, move: [.12, 1.2, .1] as const, seed: 9, wood: [30, 120, 5] as const, glow: [2, 9, 1.6] as const, air: [.017, 1.2, 2.4, .86] as const, red: 1, film: .05, rays: .32, post: [0, 0] as const }
const HERO: Shot = {
  ...base, eye: [0, 1.5, 0], at: [0, 3.2, -23], fov: 40, post: [.2, .045], glow: [5, 10, 2.1],
  trees: [[11.8, -42, .24, 26], [.78, -22.8, .28, 27, .004], [-6.3, -28.9, .31, 32, .01], [8.9, -14.3, .4, 28, -.13], [10.9, -15.5, .24, 26, -.05], [3.6, -34, .19, 25], [-4.54, -13.3, .43, 30, .005], [-14, -31, .3, 27], [2.9, -6, .02, .7, .8], [2.2, -5.2, .024, .5, -.9], [3.3, -6.6, .024, .8, .2]],
  groups: [
    { at: [-4.8, -34], lamp: [9, 19, 28], dark: .95, reach: 51, soft: .008, who: [one(reach, 6.2, 78, COAT, 0, 0, -1.5)] },
    ...pair([5.6, -30], 5, -1.3, 13.5, 32, { dark: .95, reach: 58, soft: .007 }),
    { at: [10.6, -48], lamp: [-6, 33, 26], dark: .95, reach: 34, soft: .01, who: [one(['bend', 'bow', 'bend', 'over'], 12.5, 84, COAT)] },
  ],
}
const SHOTS: Record<Setup, Shot> = {
  hero: HERO,
  alone: {
    ...base, eye: [.6, 1.1, 0], at: [-.3, 3.1, -14], fov: 42, focus: 15, seed: 21, glow: [1, 14, 1.6], post: [.12, -.03], wood: [20, 110, 4],
    trees: [[3.9, -9.6, .36, 28, .03], [-6.2, -15, .4, 30, -.02], [5.6, -21, .27, 27], [-5.4, -26, .24, 26, .02], [9.5, -17, .33, 28], [-9.6, -10.4, .3, 27]],
    groups: [{ at: [-.6, -17], lamp: [.6, 9, 8], dark: .95, reach: 44, soft: .008, who: [one(['gaze', 'ask', 'gaze', 'up'], 3.5, 48, COAT)] }],
  },
  pond: {
    ...base, eye: [-1.4, .5, 0], at: [1, .1, -20], fov: 38, focus: 22, seed: 33, glow: [3, 10, 1.7], wood: [26, 120, 6],
    trees: [[-6.6, -15, .4, 29, .03], [8.4, -17, .34, 28, -.05], [-3.4, -31, .27, 27], [10.4, -30, .28, 27], [-11.5, -22, .3, 27]],
    groups: pair([2, -26], 4, 0, 13, 28, { dark: .95, reach: 51, soft: .007 }),
  },
  bough: {
    ...base, eye: [0, 2.2, 0], at: [-.6, 4.4, -16], fov: 38, focus: 20, blur: 7, seed: 47, glow: [-4, 12, 1.6], wood: [24, 110, 5],
    trees: [[3, -5.4, .12, 9.6, .02], [-7.4, -13, .38, 29, .02], [2.6, -31, .25, 26], [6.6, -19, .3, 27, .03], [-10, -23, .31, 28]],
    groups: [{ at: [-2.7, -21], lamp: [3, 13, 9], dark: .95, reach: 44, soft: .008, who: [one(['up', 'higher', 'up', 'higher'], 4.3, 78, COAT)] }],
  },
  // Nobody stays: they step back behind the trunks one after another.
  last: {
    ...base, eye: [0, 1.2, 0], at: [0, 2.9, -20], fov: 36, focus: 20, seed: 57, glow: [0, 8, 1.9], wood: [24, 120, 3.4], move: [.05, 2.6, 0],
    trees: [[-4.6, -14.5, .5, 30, .01], [4.4, -13.6, .52, 30, -.012], [-2.1, -20, .42, 28], [2.4, -21.5, .44, 28], [-8.6, -19, .36, 28], [8.8, -18.5, .38, 28], [-6.2, -30, .4, 28], [6.4, -31, .4, 28]],
    groups: [
      { at: [-3.4, -24], lamp: [2.4, 9.6, 9], dark: .95, reach: 44, soft: .008, who: [one(['ask', 'gaze'], 3.6, 60, COAT)] },
      { at: [3.7, -25], lamp: [-2.4, 9.8, 9], dark: .95, reach: 44, soft: .008, who: [one(['lean', 'gaze'], 3.8, -70, COAT + HAIR)] },
      { at: [.2, -36], lamp: [0, 14, 13], dark: .9, reach: 51, soft: .009, who: [one(['stand', 'gaze'], 5.4, 160, COAT)] },
    ],
  },
  // The giant has come apart. They go home, each for himself.
  home: {
    ...base, eye: [.4, 1.7, 0], at: [0, 3, -24], fov: 42, focus: 24, seed: 57, glow: [0, 10, 1.6], post: [.13, .03], wood: [28, 120, 5],
    trees: [[-5.4, -14.6, .42, 30, .01], [5.8, -13.2, .44, 30, -.02], [-10.5, -21, .36, 28], [9.8, -20.5, .36, 28], [-3.2, -30, .3, 28], [4.2, -32, .3, 28]],
    groups: [
      { at: [0, -38], lamp: [0, 24, 17], dark: .9, reach: 58, soft: .009, who: [one(['loom', 'loom', 'sink'], 15, 64, ROBE)] },
      { at: [0, -23], lamp: [0, 9.4, 10], dark: .95, reach: 44, soft: .008, who: [one(WALK, 3.5, -90, COAT, -.8, .4), one(PACE, 3.8, 90, COAT, 1.1, 0), one(PACE, 3.2, -80, COAT + HAIR, -2.8, -2), one(WALK, 3.5, 82, COAT + HAIR, 3.6, -2)] },
    ],
  },
  // From behind every trunk they run together, and what stands up is one.
  rise: {
    ...base, eye: [0, 1.1, 0], at: [0, 12.8, -34], fov: 54, focus: 34, blur: 2.4, seed: 71, glow: [6, 24, 1.3], red: 1.25, rays: 2.6, move: [.08, 5, .2], wood: [30, 110, 11],
    trees: [[-12.6, -16.5, .46, 30, .03], [14.4, -15.6, .46, 30, -.03], [-17, -24, .36, 28], [19.4, -25, .36, 28], [-14.6, -34, .3, 19], [21, -33, .3, 18], [-6, -58, .3, 19], [25, -48, .32, 21]],
    groups: [
      { at: [-12.6, -40], lamp: [22, 26, 24], dark: .97, reach: 34, soft: .009, who: [one(['loom', 'reach', 'heed', 'grasp'], 18.6, 66, ROBE)] },
      { at: [0, -34], lamp: [0, 13, 14], dark: .95, reach: 12, soft: .009, who: [one(WALK, 4.6, 90, COAT, -11), one(PACE, 4.6, -90, COAT + HAIR, 11), one(PACE, 4.2, 90, COAT + HAIR, -19), one(WALK, 4.2, -90, COAT, 19)] },
    ],
  },
  meet: { ...HERO, eye: [1.2, .9, -3], at: [.6, 4.6, -26], fov: 46, seed: 58, post: [0, 0], red: 1.1, glow: [2, 12, 1.45], move: [.12, 2.4, .1] },
  // Two foreheads, as high as the trees.
  brow: {
    ...base, eye: [0, 1.4, 0], at: [0, 17.4, -40], fov: 33, focus: 38, seed: 91, glow: [0, 26, 1.5], red: 1.1, wood: [30, 120, 9],
    trees: [[-10.4, -15, .42, 30, .03], [11.2, -17, .42, 30, -.04], [-15, -30, .34, 27], [14.6, -31, .34, 27], [-4.4, -52, .26, 21], [5, -55, .26, 20]],
    groups: pair([0, -40], 12.4, 0, 35, 20, { dark: .95, reach: 102, soft: .006 }),
  },
  // Only the water. Who walks there is never seen: the lamp is behind the lens, and they are under it.
  water: {
    ...base, eye: [0, 6.4, 0], at: [0, -.6, -9.4], fov: 50, focus: 12, seed: 103, glow: [0, 14, 1.2], air: [.017, 1.2, 2.4, 0], red: 1.15, film: 1.1, wood: [30, 110, 5], move: [.1, 1.4, -.4],
    trees: [[-8.2, -13.6, .4, 29], [8.6, -15, .42, 29], [-3.6, -26, .3, 27], [4.4, -28, .3, 27], [-13, -20, .34, 28], [13, -21, .34, 28]],
    groups: [
      { at: [-2.4, -3.8], lamp: [1.2, 10.4, -9], dark: 1, reach: 26, soft: .026, who: [one(WALK, 3.3, 90, COAT, -1.4)] },
      { at: [2.8, -4.2], lamp: [-1, 10.4, -9], dark: 1, reach: 26, soft: .026, who: [one(PACE, 3.2, -90, COAT + HAIR, 1.6)] },
      { at: [.2, -8.4], lamp: [0, 10.8, -9], dark: .9, reach: 26, soft: .026, who: [one(['up', 'gaze', 'up', 'ask'], 3.2, 80, COAT)] },
    ],
  },
  // A hand comes down over the trees and closes round them.
  palm: {
    ...base, eye: [0, 1.2, 0], at: [0, 9.6, -30], fov: 48, focus: 34, seed: 113, glow: [0, 15, 1.3], red: 1.1, rays: .5, wood: [44, 120, 15],
    trees: [[-10.4, -16, .44, 30, .03], [11, -17.4, .44, 30, -.03], [-3.4, -31, .26, 14, .01], [3.2, -32, .28, 13], [-14, -30, .3, 25], [15, -31, .3, 25], [-8.6, -44, .28, 13], [8.4, -46, .28, 12]],
    groups: [{ at: [.6, -38], lamp: [0, 27, 22], dark: .95, reach: 85, soft: .006, pane: [0, 17, 24, 17], who: [one(['palm', 'close', 'palm', 'close'], 96, 0, ARM, -29, 0, -65)] }],
  },
  // Between the feet of a giant, towards the light; somebody small stands in it.
  gate: {
    ...base, eye: [.3, .7, 0], at: [0, 4.5, -22], fov: 56, focus: 24, seed: 127, glow: [0, 11, 1.35], red: 1.1, wood: [32, 120, 7], move: [.1, 2.8, .1],
    trees: [[-11.4, -17, .4, 29, .02], [11.8, -18, .4, 29, -.02], [-5.6, -33, .28, 26], [6.4, -34, .28, 26]],
    groups: [
      { at: [0, -21], lamp: [0, 14, 16], dark: .95, reach: 58, soft: .007, pane: [0, 11, 19, 11.2], who: [{ ...one(['tread', 'stamp', 'tread', 'stamp'], 18, 0, ROBE), open: .9 }] },
      { at: [.4, -33], lamp: [0, 9, 9], dark: .95, reach: 44, soft: .008, who: [one(['gaze', 'up', 'gaze', 'ask'], 3.6, 180, COAT)] },
    ],
  },
}
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), Math.max(.25, s.at[1] + q * d[1] + rise * u), s.at[2] + q * (c * d[2] - k * d[0])], focus: s.focus - dolly * u }
}
