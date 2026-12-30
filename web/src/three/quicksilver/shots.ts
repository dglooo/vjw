// ЖИДКИЙ КУБ · which solid stands on the water, where it is torn, where the lens is and how the studio is lit for it. `side` mirrors x.
import { crown, HERO, span, type P3, type Seat, type Shape } from './splash'
export type Setup = 'low' | 'face' | 'edge' | 'high' | 'shrink' | 'rain' | 'strike' | 'wall' | 'top' | 'gate' | 'stairs'
const CUBE = 0, PYRAMID = 1, FRAME = 2, STAIRS = 3 // field.glsl solid()
export interface Cast { kind: number; half: P3; seat: Seat; shape(seed: number): Shape }
const front: Seat = { at: [1, 0, 1], along: [-1, 0, 0], up: [0, 1, 0], out: [0, 0, 1], size: 1 }
const cube: Cast = { kind: CUBE, half: [1, .85, 1], seat: front, shape: () => HERO }
/** Every solid with its wound, picked by eye. */
export function cast(setup: Setup): Cast {
  switch (setup) {
    case 'wall': return { kind: CUBE, half: [.34, 1.15, 1.5], seat: { at: [.34, 0, 1.5], along: [0, 0, -1], up: [0, 1, 0], out: [1, 0, 0], size: 1.35 }, shape: () => HERO }
    case 'top': return { kind: PYRAMID, half: [1.15, .62, 1.15], seat: { at: [.5, 1.02, .5], along: [-1, 0, 0], up: [0, 0, -1], out: [0, 1, 0], size: 1 }, shape: seed => crown(seed, .5, .5, .2, 1.5, .55, .75) }
    case 'gate': return { kind: FRAME, half: [1.1, 1.1, .26], seat: { at: [-.84, .26, .22], along: [0, 0, -1], up: [0, 1, 0], out: [1, 0, 0], size: 1 }, shape: seed => span(seed, 1.68, 1.68) }
    case 'stairs': return { kind: STAIRS, half: [1, .8, 1], seat: { at: [2.35, 1.62, .63], along: [-1, 0, 0], up: [0, 0, -1], out: [0, 1, 0], size: 1 }, shape: seed => crown(seed, .47, .47, .28, 1.35, 1.3, .3) }
    default: return cube
  }
}
const house = {
  roll: 0, focus: 3.2, blur: .5, // distance, aperture
  rear: .12, // a glow of the window on the far water
  band: [.247, .15, .034, 1] as readonly [number, number, number, number], // the cobalt window: height, slope, half width, light
  lamp: [1, 1, .66, 0] as readonly [number, number, number, number], // white strips, grey card, height of the ring, a second window straight above
}
export type Shot = typeof house & { eye: P3; at: P3; fov: number }

export function shoot(setup: Setup, u: number, orbit: number, side: number): Shot {
  const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house> = {}, swing = .28): Shot => {
    const s = { ...house, ...more }, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), x = eye[0] - at[0], z = eye[2] - at[2]
    return { ...s, roll: s.roll * side, eye: [side * (at[0] + c * x + k * z), eye[1], at[2] + c * z - k * x], at: [side * at[0], at[1], at[2]], fov }
  }
  switch (setup) {
    case 'low': return make([3.096, .06 + .1 * u, 3.333], [.664, .674, 1.188], 36, {}, .16)
    case 'strike': return make([3.096 - .2 * u, .06, 3.333 - .2 * u], [.664, .674, 1.188], 36, {}, .2)
    case 'face': return make([-1.5, .3 + .15 * u, 3.5], [.25, .78, 1], 40, { focus: 3, lamp: [1, .2, .66, 0] })
    case 'edge': return make([2.15, .38 + .12 * u, 2.3], [.82, .86, 1.02], 42, { focus: 1.75, blur: .8, roll: -.1 }, .2)
    case 'high': return make([1.1, 4.7, 2.6 - .3 * u], [-.1, .6, .9], 37, { focus: 4.1, roll: -.3, band: [.02, .1, .06, 1], lamp: [1, .2, .55, 1.3] })
    case 'shrink': return make([3.5 - .014 * 64 * u, .13, 3.5 - .014 * 64 * u], [0, .45, 0], 26, { focus: 4.6 - .014 * 90 * u, blur: .6, band: [.105, .05, .034, 1] }, .12)
    case 'rain': return make([3.2, .22, 3.7], [.35, .7, .8], 44, { focus: 3.8, rear: .7, band: [.13, .1, .04, 1] })
    case 'wall': return make([1.6 - .15 * u, .22 + .1 * u, 3.1], [.62, 1.12, 1.2], 58, { focus: 1.9, blur: .8, roll: .22, band: [.36, .2, .05, 1] })
    case 'top': return make([.5, 4.5 - .5 * u, 1.2], [.02, .3, .05], 42, { focus: 3.6, band: [.02, .08, .09, 1], lamp: [.7, .5, .8, 1] }, .7)
    case 'gate': return make([.75, .5, 2.9 - .9 * u], [-.05, 1.05, 0], 48, { focus: 2.7 - .8 * u, blur: .7, lamp: [1.1, .9, .66, 0], band: [.2, .16, .05, 1.1] })
    case 'stairs': return make([-2.9, .16, 4.5 - .4 * u], [.55, .95, 0], 38, { focus: 5.2, blur: .6, lamp: [1, .4, .66, 0] })
  }
}
/** Degrees of the short side that keep the width of the shot on a narrow stage. */
export const tall = (fov: number, aspect: number) => aspect >= 1.5 ? fov : Math.min(96, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (1.5 / Math.max(aspect, .4)) ** .6) * 180 / Math.PI)
