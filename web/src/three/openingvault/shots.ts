// СВОД · the set-ups. The axis of the vault is -z; one star opening has the tip radius 1, the next one stands 1.35 further on.
export { tall } from '../quicksilver/shots'

export interface Shot {
  eye: readonly [x: number, y: number]
  yaw: number; pitch: number; roll: number; fov: number
  /** Over the shot: how the lens goes sideways and up, turns, rolls and zooms. */
  move: readonly [x: number, y: number, yaw: number, roll: number, fov: number]
  speed: number // tiers a second at rest or in the hold
  back?: boolean // looks down again, away from the light
  stay?: number // hangs between two tiers: where between them
}
const base = { eye: [0, 0] as const, yaw: 0, pitch: 0, roll: 0, fov: 76, move: [.05, .04, 0, .05, 0] as const, speed: .34 }
export const SHOTS = {
  hero: base,
  lean: { ...base, eye: [.34, -.3], yaw: .3, pitch: .2, roll: -.24, fov: 86, move: [-.3, .2, -.1, .1, 0] },
  ribs: { ...base, eye: [-.42, .16], yaw: -.74, pitch: -.1, roll: .16, fov: 74, move: [.12, -.2, .16, .08, 0], speed: .26 },
  last: { ...base, fov: 70, move: [0, 0, 0, .3, -12], speed: .16 },
  launch: { ...base, fov: 84, move: [0, 0, 0, .5, -8], speed: 1.5 },
  axis: { ...base, fov: 88, move: [.1, -.08, 0, .35, 0], speed: 1.1 },
  along: { ...base, eye: [.56, -.42], yaw: .52, pitch: .34, roll: .5, fov: 100, move: [-.3, .1, -.2, -.24, 0], speed: 1.1 },
  between: { ...base, eye: [-.5, -.2], yaw: -1.22, pitch: .1, roll: .1, fov: 88, move: [.2, .3, .3, -.16, 0], speed: .04, stay: .42 },
  back: { ...base, eye: [.2, -.24], yaw: .1, pitch: .1, roll: -.2, fov: 84, move: [-.3, .4, 0, .3, 0], speed: 1, back: true },
  edge: { ...base, eye: [.08, -.74], yaw: 0, pitch: .42, roll: .06, fov: 92, move: [-.2, .2, 0, .1, 0], speed: .9 },
  home: { ...base, fov: 96, move: [0, 0, 0, .2, -20], speed: .7 },
} satisfies Record<string, Shot>
export type Setup = keyof typeof SHOTS

/** The lens at `u` (0 to 1) of its shot, on one side or the other; `drift` keeps it alive. */
export function shoot(setup: Setup, u: number, side: number, drift: number, orbit: number) {
  const s: Shot = SHOTS[setup], [x, y, yaw, roll, fov] = s.move, k = u * orbit
  return {
    ...s, eye: [side * (s.eye[0] + x * k) + .035 * orbit * Math.sin(drift), s.eye[1] + y * k + .03 * orbit * Math.sin(.73 * drift + 1)] as const,
    yaw: side * (s.yaw + yaw * k) + .025 * orbit * Math.sin(.61 * drift + 2), pitch: s.pitch + .02 * orbit * Math.sin(.47 * drift), roll: side * (s.roll + roll * k), fov: s.fov + fov * u,
  }
}
