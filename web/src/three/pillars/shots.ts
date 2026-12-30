// СТОЛБЫ · the set-ups: where the lens is, what form the field has there, where the cold light hangs. A pillar is one unit thick; the plain is y = 0.
import type { Form } from './field'
export { tall } from '../quicksilver/shots'

export type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'low' | 'flank' | 'macro' | 'last' | 'home' | 'fall' | 'erupt' | 'titan' | 'street' | 'relief' | 'wave' | 'skyline'
const { sin, cos } = Math

export interface Shot {
  form: Form
  body: readonly [x: number, z: number]
  eye: P3; at: P3; up?: P3; fov: number; roll: number; focus: number; blur: number
  /** Over the shot: radians round the subject per radian of travel, how far the lens goes in, and up. */
  move: readonly [swing: number, dolly: number, rise: number]
  key: readonly [side: number, height: number] // degrees: from the axis of the lens to the right, above the ground
  cold: readonly [tops: number, sides: number]
  mist: readonly [amount: number, rise: number, low: number, high: number] // in the gaps; and on the ground: how bright, how high it lies
  acid: number
  roam: number // how far the thing below wanders
  spin: number // radians the lens turns about its axis over the shot
  deep: readonly [from: number, over: number, bright: number] // the light that is everywhere far down
  pool: readonly [side: number, ahead: number, size: number, bright: number] // the light one near top mirrors, seen from the lens
}
export const ray = (side: number, height: number): P3 => {
  const a = side * Math.PI / 180, e = height * Math.PI / 180
  return [cos(e) * sin(a), sin(e), -cos(e) * cos(a)]
}

const base = { roll: 0, focus: 5, blur: 3, body: [0, 0] as const, form: 'dome' as Form, key: [8, 27] as const, cold: [1, 1] as const, mist: [1, 1, .09, .5] as const, pool: [0, 0, 1, 0] as const, acid: 1.5, roam: 2.4, spin: 0, deep: [-4, 24, .27] as const, move: [.08, .9, .05] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, eye: [.75, 2.9, 15.5], at: [-.6, -2.2, 0], fov: 53, focus: 3.4, blur: 5, roll: .012, pool: [.5, .76, .1, .6] },
  low: { ...base, eye: [-6.5, 1.6, 15.5], at: [1.6, 1.4, 0], fov: 42, focus: 6, blur: 5, roam: 1.2, cold: [.55, 1.1] },
  flank: { ...base, eye: [9.6, 7, 8.8], at: [2, .8, .8], fov: 40, focus: 10, blur: 7, key: [20, 50], roam: 1.2 },
  macro: { ...base, eye: [2.6, 3, 13.4], at: [1.9, .5, 10.8], fov: 42, focus: 2.8, blur: 4, move: [.1, .3, 0], roam: 1 },
  last: { ...base, eye: [2.2, 1.7, 15], at: [-.4, -.5, 1], fov: 46, focus: 5, blur: 4, cold: [.5, .5], roll: .05, roam: 0 },
  home: { ...base, eye: [3, 8, 21.5], at: [-.6, .2, 1], fov: 46, focus: 17, blur: 7, key: [38, 55], cold: [1.4, 2.6], roam: 1, move: [.08, 3, -2] },
  fall: { ...base, form: 'well', eye: [-1.1, 7, .8], at: [17, -80, -10], up: [.25, 0, -1], fov: 72, focus: 9, blur: 1.6, key: [0, 80], cold: [1, 4], mist: [.4, 1, 0, 1], move: [0, 0, -42], roam: 0, spin: .9 },
  erupt: { ...base, form: 'titan', eye: [-5.5, 1.3, 22.5], at: [.8, 6.4, 0], fov: 54, focus: 13, blur: 6, mist: [.7, 1, .11, 1], deep: [-1, 8, .5], roam: 0, move: [.12, 2.4, .5], key: [-24, 34], cold: [1.4, 2.4], roll: -.05 },
  titan: { ...base, form: 'titan', eye: [6, 17, 25], at: [0, 1.6, 0], fov: 44, focus: 27, blur: 9, mist: [1.2, 1.4, .09, 1.2], deep: [-1, 8, .8], roam: 1, move: [.3, 3, -2], key: [-20, 50], cold: [1.4, 1.6], roll: .06 },
  street: { ...base, form: 'street', eye: [.35, .9, 20], at: [-.1, 6.4, -2], fov: 62, focus: 12, blur: 4, key: [30, 50], cold: [1.4, 2.4], move: [.05, 5.5, 0], roll: .03, mist: [.5, 1, .2, 1.8], roam: 0 },
  relief: { ...base, form: 'relief', eye: [0, 31, 2], at: [0, 0, 0], up: [.3, 0, -1], fov: 44, focus: 30, blur: 8, key: [0, 74], cold: [1.35, 1.4], mist: [1.4, 1.5, 0, 1], deep: [-1, 4, 1.1], roam: 0 },
  wave: { ...base, form: 'wave', body: [0, -12], eye: [-17, 1.3, 9.5], at: [4, 5, -1.5], fov: 58, focus: 10, roll: -.05, move: [.05, 1.5, 0], roam: 0, cold: [1.6, 2.4], mist: [1, 1, .13, 1.4] },
  skyline: { ...base, form: 'skyline', eye: [1.5, .9, 15], at: [-.5, 4.4, 0], fov: 46, focus: 14, blur: 6, mist: [.6, 1, .13, 1.2], move: [.1, 1.4, .3], roam: 0, cold: [1.6, 2.2] },
}
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise] = s.move, a = swing * orbit, c = cos(a), k = sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), s.at[1] + q * d[1] + rise * u * (rise < 0 ? .7 + .3 * u : 1), s.at[2] + q * (c * d[2] - k * d[0])], focus: s.focus - dolly * u, roll: s.roll + s.spin * u }
}
