// ДЕВЯТЬ ЛЕЗВИЙ · the set-ups: where the lens is and what form the blades take there. The ground is y = 0, the far side of the figure is -z.
export { tall } from '../quicksilver/shots'

export type P3 = readonly [x: number, y: number, z: number]
export type Form = 'relief' | 'sunk' | 'spire' | 'well' | 'wheel' | 'maze'
export type Setup = 'hero' | 'bevel' | 'low' | 'sink' | 'burst' | 'shaft' | 'inside' | 'wheel' | 'maze' | 'home'
export interface Shot {
  form: Form; eye: P3; at: P3; up?: P3; fov: number; roll: number
  /** Over the shot: radians round the subject per radian of travel, how far the lens goes in, and up; radians it turns about its axis. */
  move: readonly [swing: number, dolly: number, rise: number, spin: number]
  key: readonly [side: number, height: number, power: number] // degrees: from the far side to the right, above the ground
}
const base = { roll: 0, move: [.1, .5, 0, 0] as const, key: [-40, 25, 5.4] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, form: 'relief', eye: [0, 7.9, 4.35], at: [0, .1, .25], fov: 42.5 },
  bevel: { ...base, form: 'relief', eye: [6.1, 2.3, 3.1], at: [2.7, .5, .2], fov: 40, move: [.35, .5, 0, 0] },
  low: { ...base, form: 'relief', eye: [-3.6, 2.5, 5.8], at: [.1, .3, .1], fov: 44, move: [.4, .8, 0, 0], roll: -.03 },
  sink: { ...base, form: 'sunk', eye: [0, 8.2, 3.9], at: [0, .1, 0], fov: 40, move: [.05, 2.6, 0, .05] },
  burst: { ...base, form: 'spire', eye: [0, 9.2, 8.2], at: [0, 1.5, .1], fov: 58, move: [.5, 1.2, -1.2, 0], key: [-46, 32, 5.4] },
  shaft: { ...base, form: 'well', eye: [.2, 7.4, .5], at: [0, -6, 0], up: [.25, 0, -1], fov: 60, move: [.2, 2.6, 0, .7], key: [-30, 58, 5.5] },
  inside: { ...base, form: 'spire', eye: [4.7, 1.5, 4.4], at: [-.3, 2.7, 0], fov: 56, move: [.9, .7, .3, 0], roll: .06, key: [-75, 24, 6] },
  wheel: { ...base, form: 'wheel', eye: [0, 7.6, 7.4], at: [0, .5, .2], fov: 46, move: [.5, .8, 0, 0], key: [-50, 30, 5.4] },
  maze: { ...base, form: 'maze', eye: [-7.4, 2.7, 7.2], at: [.4, .7, 0], fov: 50, move: [.45, 1.4, .4, 0], roll: -.04, key: [35, 22, 6] },
  home: { ...base, form: 'relief', eye: [0, 12.2, 6.6], at: [0, .1, .1], fov: 41, move: [.05, 2.6, 0, 0] },
}
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise, spin] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), s.at[1] + q * d[1] + rise * u, s.at[2] + q * (c * d[2] - k * d[0])], roll: s.roll + spin * u }
}
