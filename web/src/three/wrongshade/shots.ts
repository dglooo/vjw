// ЧУЖАЯ ТЕНЬ · the set-ups: where the lens is, where the sun is, where the bodies hang and which shadow lies where.
// The floor is y = 0, the wall is z = −WALL. No plate is ever seen, only its shadow: it is told where its shadow has to fall.
import { CONE, DISC, SPIRAL, SQUARE, STAIRS, STAR } from './forms'
export { tall } from '../quicksilver/shots'

export type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'stairs' | 'above' | 'giant' | 'last' | 'burst' | 'spike' | 'inside' | 'hall'
export const WALL = 14, LINE = 6 // the form of a half-plane
const { sin, cos } = Math

/** A plaster body: 0 cube, 1 cone, 2 sphere, always in this order. */
export interface Body { at: P3; yaw: number; tip?: number; size: number; fall?: number } // `fall`: how far it goes up and down
export interface Plate {
  form: number
  on: 'floor' | 'wall'
  at: readonly [number, number] // the middle of the shadow: x and z on the floor, x and y on the wall
  size: readonly [number, number]
  turn: number
  lift: number // units along the ray from the shadow up to the plate
  lean?: number // how far the plate leans into the light: the sun stretches its shadow when it sinks
  own?: number // the body this shadow belongs to; −1: it falls on the bodies only
}
/** A black body: the outline stands on its lowest point at `at`, faces `yaw`, and is `thick` deep. `lies`: it grew straight up from the floor. */
export interface Giant { form: number; at: P3; yaw: number; size: number; thick: number; lies?: boolean; spin?: number }
export interface Shot {
  eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number
  /** Over the shot: radians round the subject per radian of travel, how far the lens goes in, and up. */
  move: readonly [swing: number, dolly: number, rise: number]
  sun: readonly [side: number, height: number] // degrees: from the axis of the lens to the right, above the floor
  coat: readonly [floor: number, wall: number]
  bodies: readonly [Body, Body, Body]
  plates: readonly Plate[] // the shadows before the drop
  giants: readonly Giant[]
  lights: readonly Plate[] // what the giants throw: light
  dark: readonly Plate[] // what stays black while the hall is lit and the shadows stand
  slice: readonly [low: P3, high: P3, tip: P3]
}

export const ray = (side: number, height: number): P3 => {
  const a = side * Math.PI / 180, e = height * Math.PI / 180
  return [cos(e) * sin(a), sin(e), cos(e) * cos(a)]
}
const add = (a: P3, b: P3, k: number): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
/** The plate in the air whose shadow is the wanted one while the sun is where the shot has it. */
export function hang(p: Plate, sun: P3) {
  const c = cos(p.turn), s = sin(p.turn), [w, h] = p.size, floor = p.on === 'floor', lean = p.lean ?? .3
  const at: P3 = floor ? [p.at[0], 0, p.at[1]] : [p.at[0], p.at[1], -WALL], u: P3 = floor ? [w * c, 0, w * s] : [w * c, w * s, 0], v: P3 = floor ? [-h * s, 0, h * c] : [-h * s, h * c, 0]
  return { o: add(at, sun, p.lift), u: add(u, sun, lean * w * .4), v: add(v, sun, lean * h) }
}
/** Where a plate throws its shadow on the floor, as an affine map from the floor to the plate. */
export function fall({ o, u, v }: ReturnType<typeof hang>, sun: P3) {
  const down = (p: P3) => [p[0] - sun[0] * p[1] / sun[1], p[2] - sun[2] * p[1] / sun[1]], [ox, oz] = down(o), [a, c] = down(u), [b, d] = down(v)
  const k = 1 / (a * d - b * c || 1e-6), m = [d * k, -b * k, -c * k, a * k]
  return { m, t: [-(m[0] * ox + m[1] * oz), -(m[2] * ox + m[3] * oz)], o: [ox, oz], u: [a, c], v: [b, d] }
}

const away: Body = { at: [0, -9, 0], yaw: 0, size: 0 }, B = -WALL + .02
const line = (x: number, y: number, turn: number, lift = 14): Plate => ({ form: LINE, on: 'wall', at: [x, y], size: [1, 1], turn: Math.PI + turn, lift, lean: 0 })
const house = { roll: 0, focus: 6, blur: 2.6, coat: [1.25, 1.75] as const, move: [.1, .6, .1] as const, sun: [75, 24] as const, giants: [], lights: [], dark: [] }
const SHOTS: Record<Exclude<Setup, 'spike'>, Shot> = {
  hero: {
    ...house, eye: [0, 1.15, 9.5], at: [0, 1.15, 0], fov: 44,
    bodies: [{ at: [-4.1, 4.65, 3.5], yaw: .03, size: 2.8, fall: .5 }, { at: [0, 4.05, -3.5], yaw: 0, size: 2.06, fall: 1.4 }, { at: [4.65, 5, -5.5], yaw: 0, size: 2.08, fall: 1.6 }],
    plates: [
      { form: SPIRAL, on: 'floor', at: [-2.2, -1.8], size: [-9, 11], turn: -.5, lift: 5, own: 0 },
      { form: STAIRS, on: 'wall', at: [7.8, 4.6], size: [8.2, 6.6], turn: 0, lift: 6, own: 1 },
      { form: STAR, on: 'wall', at: [12.4, 1.7], size: [4.6, 4.6], turn: .2, lift: 8, own: 2 },
      line(4.6, 5.4, .63),
      { form: LINE, on: 'floor', at: [-1.3, 6.3], size: [1, 1], turn: Math.PI + .26, lift: 14, lean: 0, own: -1 }, // edge-on to the sun: the near side of the cube stays dark
    ],
    slice: [[-30, 0, B], [-30, 6, B], [-8.7, 0, B]],
  },
  stairs: {
    ...house, eye: [-11, 1.3, -9.4], at: [2, 3.6, -13], fov: 50, focus: 9, sun: [62, 23], coat: [1.25, 1.35], move: [.05, .8, .2],
    bodies: [away, { at: [-3.4, 3.4, -11.4], yaw: 0, size: 1.5 }, { at: [6, 6.6, -9], yaw: 0, size: 2 }],
    plates: [
      { form: STAIRS, on: 'wall', at: [2.6, 4.4], size: [9, 6.4], turn: 0, lift: 6, own: 1 },
      { form: STAR, on: 'floor', at: [-4, -8], size: [5, 5], turn: .4, lift: 4, own: 2 },
      line(0, 8.8, .5),
    ],
    giants: [{ form: STAIRS, at: [3.4, -.2, -12.6], yaw: 0, size: 9, thick: 1.3 }, { form: STAR, at: [-5.4, -1, -7], yaw: 1.1, size: 2.4, thick: .7, spin: .4 }],
    lights: [{ form: CONE, on: 'wall', at: [1, 4], size: [16, 7], turn: -.35, lift: 6 }, { form: DISC, on: 'floor', at: [-4, -6.6], size: [4, 4], turn: 0, lift: 6 }],
    dark: [line(0, 9.8, .5)],
    slice: [[30, 0, -1.5], [30, 7, -1.5], [30, 0, -10.5]],
  },
  above: {
    ...house, eye: [0, 19, -2], at: [0, 0, -2.6], fov: 42, focus: 17, blur: 6, sun: [64, 26], coat: [1.35, 2.1], move: [.12, 1.2, 0],
    bodies: [{ at: [-7.6, 3, -1.4], yaw: .5, tip: .5, size: 1.7 }, { at: [6.6, 2.4, -6.6], yaw: .3, tip: .5, size: 1.6 }, { at: [8, 2.4, 2.4], yaw: 0, size: 1.5 }],
    plates: [
      { form: SPIRAL, on: 'floor', at: [-1.6, -2.4], size: [-6.4, 6.4], turn: .6, lift: 5, own: 0 },
      { form: STAIRS, on: 'floor', at: [6.2, -3.4], size: [5.6, -6], turn: .1, lift: 6, own: 1 },
      { form: STAR, on: 'floor', at: [6.4, 3.6], size: [3.6, 3.6], turn: .2, lift: 5, own: 2 },
      { form: LINE, on: 'floor', at: [-5.4, -2], size: [1, 1], turn: -1.15, lift: 9, lean: 0 },
    ],
    dark: [{ form: LINE, on: 'floor', at: [7.4, -2], size: [1, 1], turn: 1.95, lift: 9, lean: 0 }],
    giants: [{ form: SPIRAL, at: [-2.4, 0, -2.6], yaw: .4, size: 6.4, thick: 1.6, lies: true, spin: .5 }, { form: STAR, at: [6.6, 0, -4], yaw: 0, size: 3.8, thick: 2.4, lies: true, spin: -.6 }],
    lights: [{ form: SQUARE, on: 'floor', at: [-3.6, -2.2], size: [6.4, 6.4], turn: .3, lift: 5 }, { form: DISC, on: 'floor', at: [6.4, -2.4], size: [5, 5], turn: 0, lift: 6 }],
    slice: [[-13, .02, 5.4], [-13, .02, 1.2], [-3, .02, 5.4]],
  },
  giant: {
    ...house, eye: [0, 1.5, 17], at: [0, 4.6, -14], fov: 24, focus: 25, blur: 5, sun: [62, 25], move: [.06, 2.4, 0],
    bodies: [away, { at: [.4, 1.7, -9], yaw: 0, size: .85, fall: .9 }, away],
    plates: [{ form: SPIRAL, on: 'wall', at: [.6, 5.2], size: [7.6, 7.6], turn: 1.2, lift: 6, own: 1 }, line(-4, 8.4, .62)],
    giants: [{ form: STAR, at: [-.6, -.1, -9], yaw: .3, size: 1, thick: .3, spin: .3 }],
    lights: [{ form: DISC, on: 'wall', at: [-.6, 4.6], size: [7.4, 7.4], turn: 0, lift: 6 }],
    dark: [{ form: SPIRAL, on: 'wall', at: [.6, 5.2], size: [7.6, 7.6], turn: 1.2, lift: 6 }, line(-4, 8.4, .62)],
    slice: [[13, 0, B], [13, 3.4, B], [4.4, 0, B]],
  },
  last: {
    ...house, eye: [0, .8, 8], at: [0, 1.7, -4], fov: 44, sun: [70, 26],
    bodies: [{ at: [.6, 4.6, -2], yaw: .5, size: 3.4 }, away, away],
    plates: [
      { form: SPIRAL, on: 'floor', at: [-1, 0], size: [-7, 9], turn: .3, lift: 5 },
      { form: STAR, on: 'floor', at: [6, -4], size: [6, 6], turn: .3, lift: 6 },
      line(4, 5, .6),
    ],
    slice: [[-30, 0, B], [-30, 5.4, B], [16, 0, B]],
  },
  burst: {
    ...house, eye: [0, .6, 9], at: [.3, 3.2, -4], fov: 50, focus: 11, sun: [58, 28], move: [.12, .9, .1], coat: [1.25, 2.1],
    bodies: [{ at: [-3, 4.6, -1.4], yaw: .5, size: 1.6 }, { at: [3, 3.8, -4.4], yaw: 0, size: 1.9 }, { at: [5.5, 3.6, 1.2], yaw: 0, size: 1.2 }],
    plates: [],
    giants: [
      { form: SPIRAL, at: [-3.4, -2.6, -2.6], yaw: .3, size: 7, thick: 2, spin: .5 },
      { form: STAIRS, at: [5, -.3, -6.4], yaw: -.22, size: 8, thick: 2.4 },
      { form: STAR, at: [5.9, -.6, .8], yaw: -.45, size: 3.9, thick: .8, spin: .4 },
    ],
    lights: [{ form: SQUARE, on: 'wall', at: [0, 6], size: [12, 12], turn: .5, lift: 3 }],
    slice: [[-30, 0, B], [-30, 7.4, B], [-4, 0, B]],
  },
  // The black bodies stand where the plaster hung, and each throws the shape that it broke: a square, a cone, a disc.
  hall: {
    ...house, eye: [0, .9, 11.5], at: [0, 4.2, -14], fov: 44, focus: 15, blur: 4, sun: [58, 27], move: [.1, 1.4, .2], coat: [1.25, 2.1],
    bodies: [away, away, away], plates: [],
    giants: [
      { form: SPIRAL, at: [-6, -1, -4], yaw: .35, size: 4.6, thick: 1.3, spin: .6 }, { form: STAIRS, at: [1.4, -.1, -6], yaw: -.3, size: 5, thick: 2 },
      { form: STAR, at: [6.6, -.5, -2.4], yaw: -.35, size: 3, thick: .8, spin: .6 },
    ],
    lights: [
      { form: SQUARE, on: 'wall', at: [-11, 6.4], size: [7, 7], turn: .3, lift: 6 }, { form: CONE, on: 'wall', at: [2, 7], size: [11, 8], turn: 0, lift: 6 },
      { form: DISC, on: 'wall', at: [13, 5.4], size: [6.4, 6.4], turn: 0, lift: 6 },
    ],
    slice: [[-30, 0, B], [-30, 5.6, B], [0, 0, B]],
  },
  // A black coil as tall as a man would be, if there were one; the lens is in its lane.
  inside: {
    ...house, eye: [7.87, 1, -2], at: [7.6, 1.5, -6], fov: 62, focus: 5, sun: [58, 26], move: [.05, .8, 0], coat: [1.25, 2.1],
    bodies: [away, away, away], plates: [],
    giants: [{ form: SPIRAL, at: [0, 0, -2], yaw: 0, size: 18, thick: 2.6, lies: true }],
    lights: [{ form: SQUARE, on: 'floor', at: [6, -5.4], size: [6, 2.4], turn: .5, lift: 5 }, { form: DISC, on: 'wall', at: [6, 6], size: [6, 6], turn: 0, lift: 6 }],
    slice: [[6.8, .02, -3], [7.7, .02, -3], [5.6, .02, -11]],
  },
}
// The same second as `burst`, from where the star comes through.
const SPIKE: Shot = { ...SHOTS.burst, eye: [6.8, .4, 6.6], at: [4.6, 4.2, -2], fov: 62, focus: 7, move: [.14, 1.1, .1], slice: [[34, 0, B], [34, 8.5, B], [9, 0, B]] }
const shotOf = (setup: Setup) => setup === 'spike' ? SPIKE : SHOTS[setup]
/** The plates that hang in the sun: shadows before the drop; then what stays black in the lit hall, or the light the black bodies throw. */
export const casters = (setup: Setup, stands: boolean, swap: number): readonly Plate[] => !stands ? shotOf(setup).plates : swap ? shotOf(setup).lights : shotOf(setup).dark
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = shotOf(setup), [swing, dolly, rise] = s.move, a = swing * orbit, c = cos(a), k = sin(a), d = add(s.eye, s.at, -1), far = Math.hypot(...d), q = 1 - dolly * u / far
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), s.at[1] + q * d[1] + rise * u, s.at[2] + q * (c * d[2] - k * d[0])], focus: s.focus - dolly * u }
}
