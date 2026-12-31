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
const base = { roll: 0, move: [.1, .5, 0, 0] as const, key: [-40, 30, 5.4] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, form: 'relief', eye: [0, 7.9, 4.35], at: [0, .1, .25], fov: 42.5 },
  bevel: { ...base, form: 'relief', eye: [-6, 2.9, 2.5], at: [-3, .75, -.75], fov: 42, move: [.3, .7, 0, 0], key: [-62, 30, 5.6] },
  low: { ...base, form: 'relief', eye: [3.4, 3.4, 5.8], at: [.2, .3, .3], fov: 44, move: [.4, .9, 0, 0], roll: .03, key: [-58, 28, 5.6] },
  sink: { ...base, form: 'sunk', eye: [0, 7.4, 4], at: [0, .1, .15], fov: 42, move: [.05, 3, 0, .06] },
  burst: { ...base, form: 'spire', eye: [.6, 8.9, 7.3], at: [0, 2.5, -.3], fov: 62, move: [.8, .8, -1.6, .05], key: [-50, 34, 5.6] },
  shaft: { ...base, form: 'well', eye: [.2, 6.4, .4], at: [0, -6, 0], up: [.25, 0, -1], fov: 60, move: [.2, 3.2, 0, .7], key: [-30, 52, 4.4] },
  inside: { ...base, form: 'spire', eye: [3.9, 1.7, 4.9], at: [-.3, 3.6, -.2], fov: 62, move: [1.2, .7, .5, 0], roll: .12, key: [48, 46, 8.5] },
  wheel: { ...base, form: 'wheel', eye: [0, 8.2, 5], at: [0, .9, .1], fov: 48, move: [.5, 1.4, 0, .1], key: [-50, 32, 6] },
  maze: { ...base, form: 'maze', eye: [-3.4, 9.4, 6.4], at: [0, .9, .1], fov: 50, move: [.9, 1.8, -.8, .08], roll: -.06, key: [-58, 28, 6] },
  home: { ...base, form: 'relief', eye: [0, 10.2, 5.6], at: [0, .1, .25], fov: 42.5, move: [.05, 2.4, 0, 0] },
}
/** `near`: how much of the last shot before the drop is still in this one. The lens is flung back from there. */
export function shoot(setup: Setup, u = 0, orbit = 0, near = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise, spin] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  const eye: P3 = [s.at[0] + q * (c * d[0] + k * d[2]), s.at[1] + q * d[1] + rise * u, s.at[2] + q * (c * d[2] - k * d[0])], mix = (a: P3, b: P3): P3 => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * near) as unknown as P3
  return { ...s, eye: mix(eye, [0, 5.4, 2.8]), at: mix(s.at, [0, .1, .1]), fov: s.fov - 14 * near, roll: s.roll + spin * u }
}
