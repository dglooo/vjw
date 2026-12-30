// ТЕНИ · the set-ups: where the lens is, which trees stand before it, who throws the shadows and where their lamp hangs.
// Metres. The water is y = 0 and the lens looks along −z; yaw 90 turns a face to the right.
import type { Key } from './poses'
import { COAT, HAIR } from './people'
export { tall } from '../quicksilver/shots'

export type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'alone' | 'pond' | 'bough' | 'last' | 'home' | 'rise' | 'meet' | 'brow' | 'water' | 'palm' | 'gate'
export interface Person { at: P3; size: number; yaw: number; wear: number; keys: readonly Key[] }
export interface Group {
  at: readonly [x: number, z: number]
  lamp: P3 // aside from them, over the water, behind them
  dark: number; reach: number; soft: number // how black their shadow is, after how many metres it gets thin, how fast its edge opens
  who: readonly Person[]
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
  post: readonly [edge: number, lean: number] // the black trunk at the glass: how far it reaches into the picture
  groups: readonly Group[]
}
export const ray = (side: number, height: number): P3 => {
  const a = side * Math.PI / 180, e = height * Math.PI / 180
  return [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)]
}
const one = (keys: readonly Key[], size: number, yaw: number, wear = 0, x = 0, z = 0, y = 0): Person => ({ at: [x, y, z], size, yaw, wear, keys })
/** Two, forehead to forehead. */
const pair = (size: number, yaw = 90): readonly Person[] => {
  const a = yaw * Math.PI / 180, d = .235 * size
  return [one(['lean', 'near', 'lean', 'rest'], size * 1.03, yaw, COAT, -d * Math.sin(a), -d * Math.cos(a)), one(['meet', 'give', 'meet', 'lift'], size * .95, yaw + 180, COAT + HAIR, d * Math.sin(a), d * Math.cos(a))]
}
const reach: readonly Key[] = ['up', 'higher', 'up', 'ask'], WALK: readonly Key[] = ['step', 'past', 'pace', 'pass'], PACE: readonly Key[] = ['pace', 'pass', 'step', 'past']
const base = { roll: 0, focus: 24, blur: 5, move: [.12, 1.2, .1] as const, seed: 7, wood: [30, 120, 5] as const, glow: [2, 9, 1.75] as const, air: [.017, 1.2, 2.4, .86] as const, red: 1, post: [0, 0] as const }
const HERO: Shot = {
  ...base, eye: [0, 1.5, 0], at: [0, 3.2, -23], fov: 40, post: [.2, .045],
  trees: [[-4.54, -13.3, .43, 30, .005], [-5.3, -28.9, .31, 27, .01], [.78, -22.8, .28, 27, .004], [8.9, -14.3, .4, 28, -.13], [10.9, -15.5, .24, 26, -.05], [3.6, -34, .19, 25], [11.8, -42, .24, 26], [-14, -31, .3, 27]],
  groups: [
    { at: [-3.9, -34], lamp: [7, 13, -13], dark: .9, reach: 30, soft: .02, who: [one(reach, 4.7, 60)] },
    { at: [5.6, -30], lamp: [0, 10.4, -10], dark: .95, reach: 34, soft: .016, who: pair(4.2) },
    { at: [18, -62], lamp: [-12, 42, -26], dark: .8, reach: 30, soft: .03, who: [one(['bend', 'bow', 'bend', 'over'], 17.5, 90)] },
  ],
}
const SHOTS: Record<Setup, Shot> = {
  hero: HERO,
  alone: {
    ...base, eye: [.6, 1.1, 0], at: [-.3, 3.1, -14], fov: 42, focus: 15, seed: 21, glow: [1, 14, 1.6], post: [.12, -.03], wood: [20, 110, 4],
    trees: [[3.9, -9.6, .36, 28, .03], [-6.2, -15, .4, 30, -.02], [5.6, -21, .27, 27], [-3.6, -26, .24, 26, .02], [9.5, -17, .33, 28], [-9.6, -10.4, .3, 27]],
    groups: [{ at: [-.6, -17], lamp: [.8, 9.2, -8], dark: .95, reach: 26, soft: .018, who: [one(['gaze', 'ask', 'gaze', 'up'], 3.5, 48, COAT)] }],
  },
  pond: {
    ...base, eye: [-1.4, .5, 0], at: [1, .1, -20], fov: 38, focus: 22, seed: 33, glow: [3, 10, 1.7], wood: [26, 120, 6],
    trees: [[-6.6, -15, .4, 29, .03], [8.4, -17, .34, 28, -.05], [-3.4, -31, .27, 27], [10.4, -30, .28, 27], [-11.5, -22, .3, 27]],
    groups: [{ at: [2, -26], lamp: [.5, 11, -10], dark: .95, reach: 30, soft: .016, who: pair(4) }],
  },
  bough: {
    ...base, eye: [0, 2.2, 0], at: [-.6, 4.4, -16], fov: 38, focus: 18, blur: 8, seed: 45, glow: [-4, 12, 1.7], wood: [24, 110, 5],
    trees: [[3.3, -6.2, .11, 9.5, .02], [-6.4, -13, .38, 29, .02], [-1.4, -30, .25, 26], [6.6, -19, .3, 27, .03], [-10, -23, .31, 28]],
    groups: [{ at: [-1.9, -21], lamp: [2.6, 11.4, -9], dark: .95, reach: 26, soft: .018, who: [one(['higher', 'up', 'ask', 'up'], 4.2, 110, HAIR)] }],
  },
  // Nobody stays: they step back behind the trunks one after another.
  last: {
    ...base, eye: [0, 1.2, 0], at: [0, 2.9, -20], fov: 36, focus: 20, seed: 57, glow: [0, 8, 1.9], wood: [24, 120, 3.4], move: [.05, 2.6, 0],
    trees: [[-4.6, -14.5, .5, 30, .01], [4.4, -13.6, .52, 30, -.012], [-2.1, -20, .42, 28], [2.4, -21.5, .44, 28], [-8.6, -19, .36, 28], [8.8, -18.5, .38, 28], [-6.2, -30, .4, 28], [6.4, -31, .4, 28]],
    groups: [
      { at: [-3.4, -24], lamp: [2, 9.6, -9], dark: .95, reach: 26, soft: .018, who: [one(['ask', 'gaze'], 3.6, 60)] },
      { at: [3.7, -25], lamp: [-2, 9.8, -9], dark: .95, reach: 26, soft: .018, who: [one(['lean', 'gaze'], 3.8, -70, COAT + HAIR)] },
      { at: [.2, -36], lamp: [0, 16, -13], dark: .9, reach: 30, soft: .02, who: [one(['gaze', 'stand'], 5.6, 20, COAT)] },
    ],
  },
  // The giant has come apart. They go home, each for himself.
  home: {
    ...base, eye: [.4, 1.7, 0], at: [0, 3, -24], fov: 42, focus: 24, seed: 57, glow: [0, 10, 1.6], post: [.13, .03], wood: [28, 120, 5],
    trees: [[-5.4, -14.6, .42, 30, .01], [5.8, -13.2, .44, 30, -.02], [-10.5, -21, .36, 28], [9.8, -20.5, .36, 28], [-3.2, -30, .3, 28], [4.2, -32, .3, 28]],
    groups: [
      { at: [0, -38], lamp: [0, 26, -17], dark: .9, reach: 34, soft: .02, who: [one(['tower', 'half', 'coil'], 8.6, 0, COAT)] },
      { at: [0, -23], lamp: [0, 11, -10], dark: .95, reach: 26, soft: .018, who: [one(WALK, 3.5, -90, 0, -.8, .4), one(PACE, 3.8, 90, COAT, 1.1, 0), one(PACE, 3.2, -80, COAT + HAIR, -2.8, -2), one(WALK, 3.5, 82, HAIR, 3.6, -2)] },
    ],
  },
  // From behind every trunk they run together, and what stands up is one.
  rise: {
    ...base, eye: [0, 1.1, 0], at: [0, 9.4, -30], fov: 50, focus: 34, blur: 5, seed: 71, glow: [0, 17, 1.25], red: 1.1, move: [.08, 2.6, .2], wood: [34, 130, 10],
    trees: [[-9.5, -16.5, .46, 30, .03], [10, -15.6, .46, 30, -.03], [-15, -24, .36, 28], [15.6, -25, .36, 28], [-7.6, -31, .3, 25], [8, -30, .3, 25], [-12.5, -42, .32, 24], [12.4, -44, .32, 24]],
    groups: [
      { at: [0, -40], lamp: [0, 37, -24], dark: .95, reach: 60, soft: .012, who: [one(['coil', 'half', 'tower', 'open', 'tower', 'open'], 13.6, 0, COAT)] },
      { at: [0, -37], lamp: [0, 14, -14], dark: .95, reach: 24, soft: .02, who: [one(WALK, 4.4, 90, 0, -12), one(PACE, 4.4, -90, 0, 12), one(PACE, 4, 90, COAT, -21), one(WALK, 4, -90, COAT, 21)] },
    ],
  },
  meet: { ...HERO, eye: [1.2, .9, -3], at: [.6, 4.6, -26], fov: 46, seed: 7, post: [0, 0], red: 1.1, glow: [2, 12, 1.45], move: [.12, 2.4, .1] },
  // Two foreheads, as high as the trees.
  brow: {
    ...base, eye: [0, 1.4, 0], at: [0, 14.6, -36], fov: 40, focus: 38, seed: 91, glow: [0, 23, 1.45], red: 1.1, wood: [30, 120, 9],
    trees: [[-8.4, -15, .42, 30, .03], [9.4, -17, .42, 30, -.04], [-14, -30, .34, 27], [13.6, -31, .34, 27], [-4.4, -52, .26, 21], [5, -55, .26, 20]],
    groups: [{ at: [0, -40], lamp: [0, 31, -20], dark: .95, reach: 60, soft: .012, who: pair(12.4) }],
  },
  // Only the water. Who walks there is never seen.
  water: {
    ...base, eye: [0, 5.2, 0], at: [0, -.6, -9.6], fov: 52, focus: 12, seed: 103, glow: [0, 14, 1.3], red: 1.15, wood: [30, 110, 5], move: [.1, 1.4, -.4],
    trees: [[-7.2, -13.6, .4, 29], [7.6, -15, .42, 29], [-3.6, -24, .3, 27], [4.4, -26, .3, 27], [-13, -20, .34, 28], [13, -21, .34, 28]],
    groups: [{ at: [0, -19.6], lamp: [0, 9.8, -8.4], dark: 1, reach: 40, soft: .012, who: [one(WALK, 3, -90, 0, -1), one(PACE, 3.1, 90, COAT, 2.6), one(PACE, 2.9, -90, COAT + HAIR, 5.6)] }],
  },
  // A hand comes down over the trees and closes round them.
  palm: {
    ...base, eye: [0, 1.2, 0], at: [0, 9.6, -30], fov: 48, focus: 34, seed: 113, glow: [0, 15, 1.3], red: 1.1, wood: [36, 120, 6],
    trees: [[-10.4, -16, .44, 30, .03], [11, -17.4, .44, 30, -.03], [-2.4, -30, .32, 26, .01], [3.4, -31.5, .32, 26], [-6.8, -37, .3, 25], [8.6, -36, .3, 25], [.6, -44, .28, 23]],
    groups: [{ at: [1.4, -38], lamp: [-3, 36, -22], dark: .92, reach: 50, soft: .014, pane: [0, 14, 13, 13], who: [{ ...one(['palm', 'close', 'palm', 'close'], 74, 24, 0, -18, 0, -39) }] }],
  },
  // Between the feet of a giant, towards the light; somebody small stands in it.
  gate: {
    ...base, eye: [.3, .7, 0], at: [0, 4.5, -22], fov: 56, focus: 24, seed: 127, glow: [0, 11, 1.35], red: 1.1, wood: [32, 120, 7], move: [.1, 2.8, .1],
    trees: [[-11.4, -17, .4, 29, .02], [11.8, -18, .4, 29, -.02], [-5.6, -33, .28, 26], [6.4, -34, .28, 26]],
    groups: [
      { at: [0, -21], lamp: [0, 21, -16], dark: .95, reach: 34, soft: .014, pane: [0, 9, 11, 9.4], who: [one(['wide', 'shift', 'wide', 'shift'], 14, 0)] },
      { at: [.4, -33], lamp: [0, 10.6, -9], dark: .95, reach: 26, soft: .018, who: [one(['gaze', 'up', 'gaze', 'ask'], 3.6, 180, COAT)] },
    ],
  },
}
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), Math.max(.25, s.at[1] + q * d[1] + rise * u), s.at[2] + q * (c * d[2] - k * d[0])], focus: s.focus - dolly * u }
}
