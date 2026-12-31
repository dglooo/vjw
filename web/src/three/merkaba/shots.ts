// МЕРКАБА · the set-ups. The star hangs round the origin, its lower tip at −2 just over the water.
export { tall } from '../quicksilver/shots'
type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'side' | 'tip' | 'rift' | 'inside' | 'surface' | 'crown' | 'wide' | 'press'
export interface Shot {
  eye: P3; at: P3; up?: P3; fov: number; roll: number
  /** Seen from above it is a star of eight points; from the front the two faces look at the lens, stone before glass. */
  star?: boolean
  /** Over the shot: radians round the star per radian of travel, how far the lens goes in, and up. */
  move: readonly [swing: number, dolly: number, rise: number]
}
const SHOTS: Record<Setup, Shot> = {
  hero: { eye: [-.1, -1.72, 7.1], at: [0, -.17, 0], fov: 36, roll: 0, move: [1, .5, 0] },
  side: { eye: [-4.6, -1.3, 5], at: [.25, .12, 0], fov: 37, roll: -.03, move: [1, .5, .1] },
  tip: { eye: [2.1, -1.72, 4.1], at: [-.15, -.2, 0], fov: 50, roll: .05, move: [1, .4, .1] },
  rift: { eye: [-2.4, -.15, 2.9], at: [.35, .16, 0], fov: 40, roll: .06, move: [1, .5, .1] },
  inside: { star: true, eye: [.35, -.95, 1.35], at: [.1, .55, -2.2], fov: 74, roll: -.08, move: [1.6, .3, .2] },
  surface: { eye: [-1.5, -1.86, 3.6], at: [.3, .55, 0], fov: 62, roll: -.06, move: [1, .5, 0] },
  crown: { star: true, eye: [.6, 7.2, 1.2], at: [0, -.2, 0], up: [.2, 0, -1], fov: 38, roll: 0, move: [1.6, .8, 0] },
  wide: { eye: [.2, -1.5, 3.7], at: [0, .12, 0], fov: 46, roll: .03, move: [1, -3.5, 1.3] },
  press: { eye: [-.5, -1.5, 7.1], at: [0, .22, 0], fov: 35, roll: .02, move: [1, 1.3, .2] },
}
const DRY = -1.88 // the lens never goes under
export function shoot(setup: Setup, u = 0, orbit = 0): Shot {
  const s = SHOTS[setup], [swing, dolly, rise] = s.move, a = swing * orbit, c = Math.cos(a), k = Math.sin(a), d = [0, 1, 2].map(i => s.eye[i] - s.at[i]), q = 1 - dolly * u / Math.hypot(...d)
  return { ...s, eye: [s.at[0] + q * (c * d[0] + k * d[2]), Math.max(DRY, s.at[1] + q * d[1] + rise * u), s.at[2] + q * (c * d[2] - k * d[0])] }
}
