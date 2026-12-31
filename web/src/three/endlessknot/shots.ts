// БЕСКОНЕЧНЫЙ УЗЕЛ · the set-ups: where the lens is, what shape the line has there, whether the band is whole.
import type { Shape } from './weave'
export { tall } from '../quicksilver/shots'
export type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'corner' | 'low' | 'macro' | 'last' | 'home' | 'burst' | 'wide' | 'ride' | 'cross' | 'hole' | 'halo'
export interface Shot {
  form: Shape; open: number // 0 a whole band, 1 strands
  whole?: boolean // the knot stays inside the frame on a narrow stage too
  eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number
  move: readonly [swing: number, dolly: number, spin: number] // over the shot: radians round the subject, how far the lens goes in, radians about its axis
}
const base = { form: 'great' as Shape, open: 0, roll: 0, focus: 8, blur: 0, move: [.1, .5, 0] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, whole: true, eye: [-2.35, -.35, 8.4], at: [-.42, -.02, 0], fov: 37.6, move: [.24, .5, .02] },
  corner: { ...base, eye: [-4.7, -1.9, 3.5], at: [-1.72, -.06, 0], fov: 44, focus: 3.6, blur: 10, move: [.2, .5, .03], roll: -.05 },
  low: { ...base, whole: true, eye: [2.9, -3.3, 3.3], at: [.75, .12, 0], fov: 57, focus: 4.6, blur: 13, move: [-.24, .5, 0], roll: .16 },
  macro: { ...base, eye: [-1.3, -1.25, 2.1], at: [-.35, .1, 0], fov: 52, focus: 2.2, blur: 12, move: [.3, .35, .05] },
  last: { ...base, whole: true, eye: [-1.7, -.3, 7.9], at: [-.3, 0, 0], fov: 36, move: [.05, 2.5, .03] },
  home: { ...base, whole: true, eye: [-2.9, .4, 8.9], at: [-.42, -.02, 0], fov: 36.5, move: [.1, .9, 0] },
  burst: { ...base, form: 'burst', open: 1, eye: [.3, .2, 3.4], at: [-.4, .1, -5], fov: 84, focus: 4.4, blur: 12, move: [0, 2.7, .35] }, // the lens dives through the blow into the middle of the loops
  wide: { ...base, form: 'burst', open: 1, eye: [4.6, 5.4, 12.4], at: [0, -.3, 0], fov: 50, focus: 9, blur: 26, move: [.6, 2.4, -.14] },
  ride: { ...base, form: 'temple', eye: [0, 0, 0], at: [0, 0, 0], fov: 62, focus: 2.1, blur: 9, move: [0, 0, 0] },
  cross: { ...base, form: 'other', eye: [1.5, -1.5, 1.7], at: [.1, .05, 0], fov: 56, focus: 2.1, blur: 15, move: [.9, .3, .1], roll: .2 },
  hole: { ...base, form: 'temple', eye: [.9, .3, -4.4], at: [.8, 0, 1.4], fov: 66, focus: 3, blur: 9, move: [.1, 3.1, .7] },
  halo: { ...base, form: 'halo', open: .8, eye: [-2.4, -3, 9.8], at: [0, 0, 0], fov: 60, focus: 8, blur: 22, move: [.45, 2.4, .2] },
}
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, spin] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / (Math.hypot(...d) || 1)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), s.at[1] + q * d[1], s.at[2] + q * (c * d[2] - k * d[0])], roll: s.roll + spin * u }
}
